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

const INVISIBLE_CHARACTERS = /[\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u206F]/g;
const HAS_INVISIBLE_CHARACTERS = /[\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u206F]/;
const YEAR_PREFIX = /^(19|20)\d{2}/;
const SECTION_SEPARATORS = /[：:｜|]/;

export function stripInvisibleCharacters(value: string): string {
  return value.replace(INVISIBLE_CHARACTERS, '');
}

export function parseDocumentName(filename: string): DocumentMetadata {
  assertNonEmptyString(filename, 'filename');
  if (!filename.toLowerCase().endsWith('.md')) {
    throw new ValidationError(`Expected a .md filename, received: ${filename}`);
  }
  if (filename.includes('/') || filename.includes('\\') || filename.includes('\0')) {
    throw new ValidationError(`Filename must not contain path separators: ${filename}`);
  }

  const basename = filename.slice(0, -3);
  const visible = stripInvisibleCharacters(basename);
  const separatorIndex = visible.lastIndexOf('--');
  const headline = (separatorIndex >= 0 ? visible.slice(0, separatorIndex) : visible).trim();
  const publisher = separatorIndex >= 0 ? visible.slice(separatorIndex + 2).trim() || null : null;

  if (headline.length === 0) {
    throw new ValidationError(`Filename has no headline: ${filename}`);
  }

  const yearMatch = YEAR_PREFIX.exec(headline);
  const year = yearMatch ? Number(yearMatch[0]) : null;
  const title = (yearMatch ? headline.slice(yearMatch[0].length) : headline).trim();
  const section = title.split(SECTION_SEPARATORS)[0]?.trim() || title;

  return {
    id: sha256(filename).slice(0, 12),
    filename,
    publisher,
    year,
    title,
    section,
    hasInvisibleCharacters: HAS_INVISIBLE_CHARACTERS.test(basename),
  };
}

export function buildDocumentRecord(
  filename: string,
  corpusRelativeDir: string,
  content: string,
): CatalogDocument {
  const metadata = parseDocumentName(filename);
  const normalizedDir = corpusRelativeDir.replace(/\\/g, '/').replace(/\/+$/, '');
  return {
    ...metadata,
    path: normalizedDir ? `${normalizedDir}/${filename}` : filename,
    bytes: Buffer.byteLength(content, 'utf8'),
    sha256: sha256(content),
  };
}
