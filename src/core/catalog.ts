/**
 * Catalog generation, validation and loading for the raw Markdown corpus.
 */

import {
  CatalogError,
  ValidationError,
  assertNonEmptyString,
  assertPlainObject,
} from '../utils/errors.ts';
import { listMarkdownFiles, readUtf8File, readJsonFile } from '../utils/fs.ts';
import { buildDocumentRecord, type CatalogDocument } from './document.ts';
import { resolveConflicts, type ConflictPolicy, type ConflictRecord } from './index-builder/conflicts.ts';
import { assertStableId, compareText } from './index-builder/stable-id.ts';

export const CATALOG_SCHEMA_VERSION = 2;

export interface CatalogManifest {
  /** Schema version of the manifest format. */
  schemaVersion: number;
  /** ISO-8601 timestamp of generation, or null when generated deterministically. */
  generatedAt: string | null;
  /** Repository-relative path to the corpus directory. */
  corpusRoot: string;
  /** Number of documents in the manifest. */
  count: number;
  /** Number of distinct SHA-256 content digests. */
  uniqueSha256: number;
  /** Sorted distinct publisher names. */
  publishers: string[];
  /** Sorted distinct publication years. */
  years: number[];
  /** Sorted document entries. */
  documents: CatalogDocument[];
  /** Deterministic conflict resolution log. */
  conflicts?: ConflictRecord[];
}

export interface BuildCatalogOptions {
  generatedAt?: string | null;
  corpusRoot?: string;
  /** Duplicate-path policy (default: first-wins). */
  conflictPolicy?: ConflictPolicy;
}

function requireString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError(`Catalog document "${key}" must be a non-empty string`);
  }
  return value;
}

function requireInteger(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`Catalog document "${key}" must be a non-negative integer`);
  }
  return value;
}

export async function buildCatalog(
  corpusRoot: string,
  options: BuildCatalogOptions = {},
): Promise<CatalogManifest> {
  assertNonEmptyString(corpusRoot, 'corpusRoot');
  const files = await listMarkdownFiles(corpusRoot);
  const records: CatalogDocument[] = [];

  for (const file of files) {
    const content = await readUtf8File(file.absolutePath);
    records.push(buildDocumentRecord(file.filename, '.', content));
  }

  const resolved = resolveConflicts(records, { policy: options.conflictPolicy });
  const documents = resolved.records;

  const publishers = [...new Set(documents.map((doc) => doc.publisher).filter((p): p is string => p !== null))].sort(compareText);
  const years = [...new Set(documents.map((doc) => doc.year).filter((y): y is number => y !== null))].sort((a, b) => a - b);

  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    generatedAt: options.generatedAt ?? null,
    corpusRoot: options.corpusRoot ?? corpusRoot.replace(/\\/g, '/'),
    count: documents.length,
    uniqueSha256: new Set(documents.map((doc) => doc.sha256)).size,
    publishers,
    years,
    documents,
    conflicts: resolved.conflicts,
  };
}

export function validateCatalog(input: unknown): CatalogManifest {
  const record = assertPlainObject(input, 'Catalog manifest');

  if (record.schemaVersion !== CATALOG_SCHEMA_VERSION) {
    throw new ValidationError(`Unsupported catalog schemaVersion: ${String(record.schemaVersion)}`);
  }
  if (record.generatedAt !== null && typeof record.generatedAt !== 'string') {
    throw new ValidationError('Catalog generatedAt must be a string or null');
  }
  assertNonEmptyString(record.corpusRoot, 'Catalog corpusRoot');
  requireInteger(record, 'count');
  requireInteger(record, 'uniqueSha256');

  if (!Array.isArray(record.publishers) || !record.publishers.every((p) => typeof p === 'string')) {
    throw new ValidationError('Catalog publishers must be an array of strings');
  }
  if (!Array.isArray(record.years) || !record.years.every((y) => typeof y === 'number' && Number.isInteger(y))) {
    throw new ValidationError('Catalog years must be an array of integers');
  }
  if (!Array.isArray(record.documents)) {
    throw new ValidationError('Catalog documents must be an array');
  }
  if (record.conflicts !== undefined && !Array.isArray(record.conflicts)) {
    throw new ValidationError('Catalog conflicts must be an array');
  }

  const seenPaths = new Set<string>();
  const seenIds = new Set<string>();
  for (const [index, item] of record.documents.entries()) {
    const doc = assertPlainObject(item, `Catalog document at index ${index}`);
    const id = assertStableId(doc.id, `Catalog document id at index ${index}`);
    const filename = requireString(doc, 'filename');
    const pathValue = requireString(doc, 'path');
    requireString(doc, 'title');
    requireString(doc, 'section');
    requireString(doc, 'sha256');
    if (doc.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(String(doc.sha256))) {
      throw new ValidationError(`Invalid sha256 digest for document ${filename}`);
    }
    if (typeof doc.bytes !== 'number' || !Number.isInteger(doc.bytes) || doc.bytes < 0) {
      throw new ValidationError(`Invalid byte length for document ${filename}`);
    }
    if (doc.publisher !== null && typeof doc.publisher !== 'string') {
      throw new ValidationError(`Invalid publisher for document ${filename}`);
    }
    if (doc.year !== null && (typeof doc.year !== 'number' || !Number.isInteger(doc.year))) {
      throw new ValidationError(`Invalid year for document ${filename}`);
    }
    if (typeof doc.hasInvisibleCharacters !== 'boolean') {
      throw new ValidationError(`Invalid hasInvisibleCharacters flag for document ${filename}`);
    }
    if (seenPaths.has(pathValue)) {
      throw new ValidationError(`Duplicate document path in catalog: ${pathValue}`);
    }
    if (seenIds.has(id)) {
      throw new ValidationError(`Duplicate document id in catalog: ${id}`);
    }
    seenPaths.add(pathValue);
    seenIds.add(id);
  }

  if (record.count !== record.documents.length) {
    throw new ValidationError('Catalog count does not match documents length');
  }
  if (record.uniqueSha256 > record.documents.length) {
    throw new ValidationError('Catalog uniqueSha256 exceeds document count');
  }
  const sortedPaths = [...seenPaths].sort(compareText);
  for (let i = 1; i < sortedPaths.length; i += 1) {
    if (compareText(sortedPaths[i - 1], sortedPaths[i]) > 0) {
      throw new ValidationError('Catalog documents are not deterministically sorted by path');
    }
  }

  return record as unknown as CatalogManifest;
}

export async function loadCatalog(manifestPath: string): Promise<CatalogManifest> {
  assertNonEmptyString(manifestPath, 'manifestPath');
  let raw: string;
  try {
    raw = await readJsonFile(manifestPath);
  } catch (error) {
    if (error instanceof CatalogError && error.code === 'DOCUMENT_NOT_FOUND') {
      throw new CatalogError(`Catalog manifest does not exist: ${manifestPath}`, 'CATALOG_NOT_FOUND');
    }
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new CatalogError(
      `Failed to parse catalog JSON: ${error instanceof Error ? error.message : String(error)}`,
      'INVALID_JSON',
    );
  }
  return validateCatalog(parsed);
}
