/**
 * Content pipeline stage 4: build a deterministic, validated content index.
 *
 * Input: ParsedDocument[] paired with Classification[].
 * Output: ContentIndex with aggregate statistics and sorted IndexEntry[].
 * Pure aggregation: no filesystem access.
 */

import { ValidationError, assertPlainObject } from '../utils/errors.ts';
import { buildSlug } from './metadata/slug.ts';
import type {
  Classification,
  ClassSummary,
  ContentClass,
  ContentIndex,
  IndexEntry,
  ParsedDocument,
} from './types.ts';

export const CONTENT_INDEX_SCHEMA_VERSION = 2;
const CONTENT_CLASSES: readonly ContentClass[] = ['promotional', 'informational', 'unclassified'];
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

export interface IndexBuildOptions {
  /** Repository-relative path to the corpus directory. */
  corpusRoot?: string;
}

export interface IndexedDocumentPair {
  document: ParsedDocument;
  classification: Classification;
}

function assertClassification(value: Classification, index: number): void {
  assertPlainObject(value, `Classification at index ${index}`);
  if (!CONTENT_CLASSES.includes(value.category)) {
    throw new ValidationError(`Invalid classification category at index ${index}: ${String(value.category)}`);
  }
  if (typeof value.confidence !== 'number' || !Number.isFinite(value.confidence) || value.confidence < 0 || value.confidence > 1) {
    throw new ValidationError(`Invalid classification confidence at index ${index}`);
  }
  if (!Array.isArray(value.rules) || value.rules.some((rule) => typeof rule !== 'string')) {
    throw new ValidationError(`Invalid classification rules at index ${index}`);
  }
  if (!Array.isArray(value.links) || value.links.some((link) => typeof link !== 'string')) {
    throw new ValidationError(`Invalid classification links at index ${index}`);
  }
}

function assertParsedDocument(value: ParsedDocument, index: number): void {
  assertPlainObject(value, `Parsed document at index ${index}`);
  assertPlainObject(value.filenameMetadata, `Parsed document filenameMetadata at index ${index}`);
  if (typeof value.normalizedBody !== 'string' || typeof value.body !== 'string') {
    throw new ValidationError(`Parsed document body must be strings at index ${index}`);
  }
  if (typeof value.sha256 !== 'string' || !SHA256_PATTERN.test(value.sha256)) {
    throw new ValidationError(`Invalid sha256 digest at index ${index}`);
  }
  if (typeof value.bytes !== 'number' || !Number.isInteger(value.bytes) || value.bytes < 0) {
    throw new ValidationError(`Invalid byte length at index ${index}`);
  }
}

/** Build a content index from paired parser and classifier outputs. */
export function buildContentIndex(
  pairs: readonly IndexedDocumentPair[],
  options: IndexBuildOptions = {},
): ContentIndex {
  if (!Array.isArray(pairs)) {
    throw new ValidationError('Indexed document pairs must be an array');
  }
  assertPlainObject(options, 'Index build options');
  const corpusRoot = options.corpusRoot ?? 'docs/content/raw';
  if (typeof corpusRoot !== 'string' || corpusRoot.trim().length === 0) {
    throw new ValidationError('Index build options.corpusRoot must be a non-empty string');
  }

  const seenPaths = new Set<string>();
  const entries: IndexEntry[] = [];

  for (const [index, pair] of pairs.entries()) {
    assertPlainObject(pair, `Indexed pair at index ${index}`);
    const { document, classification } = pair;
    assertParsedDocument(document, index);
    assertClassification(classification, index);
    if (seenPaths.has(document.path)) {
      throw new ValidationError(`Duplicate document path in index input: ${document.path}`);
    }
    seenPaths.add(document.path);

    const fm = document.frontMatter;
    const meta = document.filenameMetadata;
    const title = fm?.title ?? meta.title;
    const date = fm?.date ?? document.bodyDate;
    const slug = fm?.slug ?? buildSlug({
      title,
      category: fm?.category ?? meta.section,
      source: fm?.source ?? meta.publisher ?? undefined,
      year: meta.year,
      date: date ?? undefined,
    });

    entries.push({
      id: document.id,
      filename: document.filename,
      path: document.path,
      title,
      section: fm?.category ?? meta.section,
      publisher: fm?.source ?? meta.publisher,
      year: meta.year,
      date,
      slug,
      status: fm?.status ?? 'raw',
      contentClass: classification.category,
      confidence: classification.confidence,
      rules: [...classification.rules],
      links: [...new Set([...document.links, ...classification.links])].sort((a, b) => a.localeCompare(b)),
      hasInvisibleCharacters: meta.hasInvisibleCharacters,
      bytes: document.bytes,
      sha256: document.sha256,
    });
  }

  entries.sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
  const counts = new Map<ContentClass, number>(CONTENT_CLASSES.map((category) => [category, 0]));
  for (const entry of entries) {
    counts.set(entry.contentClass, (counts.get(entry.contentClass) ?? 0) + 1);
  }

  const publishers = [...new Set(entries.map((entry) => entry.publisher).filter((p): p is string => p !== null))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const years = [...new Set(entries.map((entry) => entry.year).filter((y): y is number => y !== null))]
    .sort((a, b) => a - b);
  const linkHosts = [...new Set(entries.flatMap((entry) => entry.links.map((link) => {
    try {
      return new URL(link).hostname;
    } catch {
      return '';
    }
  }).filter((host) => host.length > 0)))].sort((a, b) => a.localeCompare(b));

  const classes: ClassSummary[] = CONTENT_CLASSES.map((category) => ({
    category,
    count: counts.get(category) ?? 0,
  }));

  return {
    schemaVersion: CONTENT_INDEX_SCHEMA_VERSION,
    corpusRoot: corpusRoot.replace(/\\/g, '/').replace(/\/+$/, ''),
    count: entries.length,
    uniqueSha256: new Set(entries.map((entry) => entry.sha256)).size,
    publishers,
    years,
    classes,
    linkHosts,
    documents: entries,
  };
}

/** Validate the shape of a generated or persisted content index. */
export function validateContentIndex(input: unknown): ContentIndex {
  const record = assertPlainObject(input, 'Content index');
  if (record.schemaVersion !== CONTENT_INDEX_SCHEMA_VERSION) {
    throw new ValidationError(`Unsupported content index schemaVersion: ${String(record.schemaVersion)}`);
  }
  if (typeof record.corpusRoot !== 'string' || record.corpusRoot.trim().length === 0) {
    throw new ValidationError('Content index corpusRoot must be a non-empty string');
  }
  if (typeof record.count !== 'number' || !Number.isInteger(record.count) || record.count < 0) {
    throw new ValidationError('Content index count must be a non-negative integer');
  }
  if (!Array.isArray(record.documents) || record.documents.length !== record.count) {
    throw new ValidationError('Content index documents length must equal count');
  }
  if (!Array.isArray(record.classes) || !Array.isArray(record.linkHosts)
    || !Array.isArray(record.publishers) || !Array.isArray(record.years)) {
    throw new ValidationError('Content index aggregate fields must be arrays');
  }
  for (const entry of record.documents) {
    assertParsedDocumentShape(entry);
    if (!CONTENT_CLASSES.includes(entry.contentClass as ContentClass)) {
      throw new ValidationError(`Invalid contentClass for ${String(entry.filename)}`);
    }
  }
  return input as unknown as ContentIndex;
}

function assertParsedDocumentShape(entry: unknown): void {
  const record = assertPlainObject(entry, 'Index entry');
  if (typeof record.id !== 'string' || typeof record.filename !== 'string'
    || typeof record.path !== 'string' || typeof record.title !== 'string'
    || typeof record.section !== 'string' || typeof record.sha256 !== 'string'
    || !SHA256_PATTERN.test(record.sha256)) {
    throw new ValidationError('Index entry has invalid required fields');
  }
  if (typeof record.confidence !== 'number' || record.confidence < 0 || record.confidence > 1) {
    throw new ValidationError('Index entry confidence must be within [0, 1]');
  }
  if (!Array.isArray(record.rules) || !Array.isArray(record.links)) {
    throw new ValidationError('Index entry rules and links must be arrays');
  }
}
