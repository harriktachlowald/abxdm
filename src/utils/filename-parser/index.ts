/**
 * Filename normalization utilities for legacy Chinese corpus Markdown files.
 */

export {
  detectEncodingArtifacts,
  hasInvisibleCharacters,
  normalizeEncodingArtifacts,
  stripInvisibleCharacters,
  toHalfWidthAscii,
  type EncodingArtifactReport,
} from './encoding.ts';
export {
  isValidCalendarDate,
  normalizeDate,
  parseBodyUpdateDate,
  parseDate,
  type ParsedDate,
} from './date.ts';
export {
  normalizeChineseTitle,
  type NormalizedTitle,
} from './title.ts';
