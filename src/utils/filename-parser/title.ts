/**
 * Chinese headline normalization for legacy corpus filenames.
 */

import { ValidationError } from '../errors.ts';
import { hasInvisibleCharacters, normalizeEncodingArtifacts, toHalfWidthAscii } from './encoding.ts';

const YEAR_PREFIX = /^(19|20)\d{2}/;
const SECTION_SEPARATORS = /[：:｜|]/;
const LEADING_TRAILING_PUNCTUATION = /^[\s\-_—–:：｜|/\\·•.,，。、]+|[\s\-_—–:：｜|/\\·•.,，。、]+$/g;
const PUBLISHER_SEPARATOR = '--';

export interface NormalizedTitle {
  /** Cleaned headline without year prefix, publisher suffix or invisible characters. */
  title: string;
  /** Leading section label before the first Chinese/ASCII separator. */
  category: string;
  /** Publisher suffix after the final '--' separator, when present. */
  source: string | null;
  /** Four-digit year prefix, when present. */
  year: number | null;
  /** True when the original input contained BOM or zero-width/bidi characters. */
  hasInvisibleCharacters: boolean;
  /** True when the original input contained full-width ASCII or mojibake artifacts. */
  hadEncodingArtifacts: boolean;
}

/**
 * Split a legacy corpus filename (without the .md extension) into normalized
 * title, category, source and year fields.
 */
export function normalizeChineseTitle(input: string): NormalizedTitle {
  if (typeof input !== 'string' || input.trim().length === 0) {
    throw new ValidationError('filename stem must be a non-empty string');
  }

  const invisible = hasInvisibleCharacters(input);
  const hadEncodingArtifacts = invisible || /[！-～]|[\u00C3\u00C2][\u0080-\u00BF]|[\u00A0\u3000\uFFFD]/.test(input);

  // Strip invisible characters before splitting so BOM inside "--" or separators
  // cannot break structural parsing. Keep full-width punctuation (e.g. "：")
  // intact for baseline title compatibility; only normalize ASCII letters/digits.
  const cleaned = normalizeEncodingArtifacts(input);
  const separatorIndex = cleaned.lastIndexOf(PUBLISHER_SEPARATOR);
  const rawHeadline = separatorIndex >= 0 ? cleaned.slice(0, separatorIndex) : cleaned;
  const source = separatorIndex >= 0
    ? cleaned.slice(separatorIndex + PUBLISHER_SEPARATOR.length).replace(LEADING_TRAILING_PUNCTUATION, '').trim() || null
    : null;

  const yearMatch = YEAR_PREFIX.exec(rawHeadline.trim());
  const year = yearMatch ? Number(yearMatch[0]) : null;
  const withoutYear = yearMatch ? rawHeadline.trim().slice(yearMatch[0].length) : rawHeadline.trim();

  const title = withoutYear
    .replace(LEADING_TRAILING_PUNCTUATION, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (title.length === 0) {
    throw new ValidationError('filename stem has no usable title');
  }

  const category = title.split(SECTION_SEPARATORS)[0]?.replace(/\s+/g, ' ').trim() || title;

  return {
    title,
    category,
    source,
    year,
    hasInvisibleCharacters: invisible,
    hadEncodingArtifacts,
  };
}
