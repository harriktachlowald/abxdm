/**
 * Filename parsing and document fingerprinting for the raw Markdown corpus.
 * Normalization primitives live in src/utils/filename-parser/.
 */

import { ValidationError, assertNonEmptyString } from '../utils/errors.ts';
import {
  extractFilenameStem,
} from './metadata/front-matter.ts';
import {
  hasInvisibleCharacters,
  normalizeChineseTitle,
  stripInvisibleCharacters,
} from '../utils/filename-parser/index.ts';
import { sha256 } from '../utils/fs.ts';
import { deriveStableId } from './index-builder/stable-id.ts';

export interface DocumentMetadata {
  /** Stable identifier derived from the exact filename. */
  id: string;
  /** Original filename, byte-for-byte as stored on disk. */
  filename: string;
  /** Publisher suffix after the final `--` separator, when present. */
  publisher: string | null;
  /** Four-digit publication year detected at the start of the headline. */
  year: number | null;
  /** Headline with the year prefix and invisible characters removed. */
  title: string;
  /** Leading section label before the first title separator. */
  section: string;
  /** True when the filename contains BOM or zero-width/invisible characters. */
  hasInvisibleCharacters: boolean;
}

export interface CatalogDocument extends DocumentMetadata {
  /** Path relative to the repository root, using forward slashes. */
  path: string;
  /** UTF-8 byte length of the document body. */
  bytes: number;
  /** SHA-256 digest of the raw UTF-8 content. */
  sha256: string;
}

export { stripInvisibleCharacters };

export function parseDocumentName(filename: string): DocumentMetadata {
  const basename = extractFilenameStem(filename);
  const normalized = normalizeChineseTitle(basename);

  return {
    id: deriveStableId({ path: filename, filename }),
    filename,
    publisher: normalized.source,
    year: normalized.year,
    title: normalized.title,
    section: normalized.category,
    hasInvisibleCharacters: hasInvisibleCharacters(basename),
  };
}

export function buildDocumentRecord(
  filename: string,
  corpusRelativeDir: string,
  content: string,
): CatalogDocument {
  const normalizedDir = corpusRelativeDir.replace(/\\/g, '/').replace(/\/+$/, '');
  const pathValue = normalizedDir ? `${normalizedDir}/${filename}` : filename;
  const contentSha256 = sha256(content);
  const metadata = parseDocumentName(filename);
  return {
    ...metadata,
    id: deriveStableId({ path: pathValue, filename, sha256: contentSha256 }),
    path: pathValue,
    bytes: Buffer.byteLength(content, 'utf8'),
    sha256: sha256(content),
  };
}
