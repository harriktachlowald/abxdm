/**
 * Content pipeline stage 1: load raw Markdown documents from a corpus directory.
 *
 * Input: corpus root directory (string) and optional path/limits.
 * Output: LoadedDocument[] with content, UTF-8 byte length and SHA-256 digest.
 * No parsing or classification is performed here.
 */

import path from 'node:path';
import { assertNonEmptyString, assertPlainObject } from '../utils/errors.ts';
import { listMarkdownFiles, readUtf8File, resolveContainedPath, sha256 } from '../utils/fs.ts';
import { parseDocumentName } from './document.ts';
import type { LoadedDocument } from './types.ts';

export interface LoadOptions {
  /** Maximum number of documents to load; must be a positive integer. */
  limit?: number;
  /** Filter by exact filename, relative to the corpus root. */
  include?: readonly string[];
  /** Return only documents whose UTF-8 byte length is at most this value. */
  maxBytes?: number;
}

export interface LoadResult {
  /** Loaded documents sorted by filename. */
  documents: LoadedDocument[];
  /** Total bytes of all returned documents. */
  totalBytes: number;
}

function validateOptions(options: LoadOptions): Required<Pick<LoadOptions, 'limit' | 'maxBytes'>> & { include: Set<string> | null } {
  assertPlainObject(options, 'Load options');
  const limit = options.limit;
  const maxBytes = options.maxBytes;
  if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) {
    throw new TypeError('Load options.limit must be a positive integer');
  }
  if (maxBytes !== undefined && (!Number.isInteger(maxBytes) || maxBytes < 0)) {
    throw new TypeError('Load options.maxBytes must be a non-negative integer');
  }
  const include = options.include === undefined
    ? null
    : new Set(options.include.map((item) => assertNonEmptyString(item, 'Load options.include entry')));
  return { limit: limit ?? Number.POSITIVE_INFINITY, maxBytes: maxBytes ?? Number.POSITIVE_INFINITY, include };
}

/**
 * Read every Markdown file under `corpusRoot` and return self-contained records.
 * Paths are validated to remain inside the corpus root before any read.
 */
export async function loadCorpus(corpusRoot: string, options: LoadOptions = {}): Promise<LoadResult> {
  assertNonEmptyString(corpusRoot, 'corpusRoot');
  const { limit, maxBytes, include } = validateOptions(options);
  const absoluteRoot = path.resolve(corpusRoot);
  const files = await listMarkdownFiles(absoluteRoot);
  const documents: LoadedDocument[] = [];

  for (const file of files) {
    if (documents.length >= limit) {
      break;
    }
    if (include !== null && !include.has(file.relativePath)) {
      continue;
    }
    const safePath = resolveContainedPath(absoluteRoot, file.relativePath);
    const content = await readUtf8File(safePath);
    const bytes = Buffer.byteLength(content, 'utf8');
    if (bytes > maxBytes) {
      continue;
    }
    documents.push({
      id: parseDocumentName(file.filename).id,
      filename: file.filename,
      path: file.relativePath,
      content,
      bytes,
      sha256: sha256(content),
    });
  }

  return {
    documents,
    totalBytes: documents.reduce((sum, doc) => sum + doc.bytes, 0),
  };
}
