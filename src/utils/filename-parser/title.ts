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
