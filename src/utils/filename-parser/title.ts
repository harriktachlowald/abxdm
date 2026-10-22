/**
 * Chinese headline normalization for legacy corpus filenames.
 */

import { ValidationError } from '../errors.ts';
import { hasInvisibleCharacters, normalizeEncodingArtifacts, toHalfWidthAscii } from './encoding.ts';

const YEAR_PREFIX = /^(19|20)\d{2}/;
const SECTION_SEPARATORS = /[：:｜|]/;
const LEADING_TRAILING_PUNCTUATION = /^[\s\-_—–:：｜|/\\·•.,，。、]+|[\s\-_—–:：｜|/\\·•.,，。、]+$/g;
const PUBLISHER_SEPARATOR = '--';

