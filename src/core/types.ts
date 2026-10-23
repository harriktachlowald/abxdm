/**
 * Explicit input/output contracts shared by the content pipeline modules.
 *
 * Module boundaries:
 *   loader.ts      -> LoadedDocument[]
 *   parser.ts      -> ParsedDocument
 *   classifier.ts  -> Classification
 *   index.ts       -> ContentIndex
 *   pipeline.ts    -> PipelineResult (orchestrates the four stages)
 */

import type { FrontMatter } from './metadata/schema.ts';

/** A single raw Markdown document read from disk. */
export interface LoadedDocument {
  /** Stable identifier derived from the exact filename. */
  id: string;
  /** Original filename, byte-for-byte as stored on disk. */
  filename: string;
  /** Repository-relative path, using forward slashes. */
  path: string;
  /** Raw UTF-8 file content. */
  content: string;
  /** UTF-8 byte length of the content. */
  bytes: number;
  /** SHA-256 digest of the raw UTF-8 content. */
  sha256: string;
}
