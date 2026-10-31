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
