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

