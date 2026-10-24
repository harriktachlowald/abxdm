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

/** Classification bucket for a parsed document. */
export type ContentClass = 'promotional' | 'informational' | 'unclassified';

/** Deterministic classification result with the evidence used to derive it. */
export interface Classification {
  /** Content bucket assigned by the classifier. */
  category: ContentClass;
  /** Confidence score in the range [0, 1]. */
  confidence: number;
  /** Ordered rule identifiers that matched. */
  rules: string[];
  /** Normalized external URLs found in the document body. */
  links: string[];
}

/** Parsed representation of one loaded document. */
export interface ParsedDocument {
  /** Source document identifier and path for traceability. */
  id: string;
  filename: string;
  path: string;
  sha256: string;
  bytes: number;
  /** Filename-derived metadata (always available for legacy corpus files). */
  filenameMetadata: {
    title: string;
    section: string;
    publisher: string | null;
    year: number | null;
    hasInvisibleCharacters: boolean;
  };
  /** Validated front-matter, when the document carries a header block. */
  frontMatter: FrontMatter | null;
  /** Markdown body with front-matter removed. */
  body: string;
  /** Normalized body text used for classification (trimmed, whitespace collapsed). */
  normalizedBody: string;
  /** Date found in the document body (e.g. 更新时间), when present. */
  bodyDate: string | null;
  /** Normalized external URLs found in the document body. */
  links: string[];
}

/** Entry in the generated content index. */
export interface IndexEntry {
  id: string;
  filename: string;
  path: string;
  title: string;
  section: string;
  publisher: string | null;
  year: number | null;
  date: string | null;
  slug: string | null;
  status: string | null;
  contentClass: ContentClass;
  confidence: number;
  rules: string[];
  links: string[];
  hasInvisibleCharacters: boolean;
  bytes: number;
  sha256: string;
}

/** Aggregated counts for one classification bucket. */
export interface ClassSummary {
  category: ContentClass;
  count: number;
}

/** Generated index artifact. */
export interface ContentIndex {
  /** Index format version. */
  schemaVersion: 2;
  /** Repository-relative path to the corpus directory. */
  corpusRoot: string;
  /** Total number of indexed documents. */
  count: number;
  /** Sorted distinct SHA-256 digests count. */
  uniqueSha256: number;
  /** Sorted distinct publisher names. */
  publishers: string[];
  /** Sorted distinct publication years. */
  years: number[];
  /** Per-class document counts, always including all three buckets. */
  classes: ClassSummary[];
  /** Sorted distinct external link hosts. */
  linkHosts: string[];
  /** Documents sorted by path. */
  documents: IndexEntry[];
}
