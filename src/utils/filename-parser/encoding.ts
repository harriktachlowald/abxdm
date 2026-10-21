/**
 * Legacy encoding-artifact detection and cleanup for corpus filenames and titles.
 */

export interface EncodingArtifactReport {
  /** BOM (U+FEFF) occurrences. */
  bom: number;
  /** Zero-width / joiner characters (U+200B-U+200F, U+2060-U+206F). */
  zeroWidth: number;
  /** Bidirectional override characters (U+202A-U+202E). */
  bidi: number;
  /** Full-width ASCII letters, digits, and punctuation. */
  fullWidth: number;
  /** Other whitespace or replacement characters repaired during normalization. */
  other: number;
}

const BOM = /\uFEFF/g;
const ZERO_WIDTH = /[\u200B-\u200F\u2060-\u206F]/g;
const BIDI = /[\u202A-\u202E]/g;
const HAS_INVISIBLE = /[\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u206F]/;
const FULL_WIDTH = /[！-～]/g;
const OTHER_ARTIFACTS = /[\u00A0\u3000\uFFFD\u0000-\u001F]/g;
/** Common UTF-8-bytes-decoded-as-Windows-1252 sequences seen in legacy exports. */
const MOJIBAKE_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\u00C3\u00A9/g, 'é'],
  [/\u00C3\u00A8/g, 'è'],
  [/\u00C3\u00A0/g, 'à'],
  [/\u00C3\u00B4/g, 'ô'],
  [/\u00C3\u00BC/g, 'ü'],
  [/\u00C2\u00A0/g, ' '],
  [/\u00E4\u00B8\u00AD\u00E5\u00A4\u00B1/g, '中'],
];

function countMatches(value: string, pattern: RegExp): number {
  return (value.match(pattern) ?? []).length;
}

export function detectEncodingArtifacts(value: string): EncodingArtifactReport {
  return {
    bom: countMatches(value, BOM),
    zeroWidth: countMatches(value, ZERO_WIDTH),
    bidi: countMatches(value, BIDI),
    fullWidth: countMatches(value, FULL_WIDTH),
    other: countMatches(value, OTHER_ARTIFACTS),
  };
}

export function hasInvisibleCharacters(value: string): boolean {
  return HAS_INVISIBLE.test(value);
}

/** Convert full-width ASCII characters (U+FF01-U+FF5E) to half-width ASCII. */
export function toHalfWidthAscii(value: string): string {
  return value.replace(FULL_WIDTH, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xFEE0),
  );
}

/**
 * Remove invisible characters, repair common mojibake and normalize whitespace.
 * CJK characters themselves are preserved verbatim.
 */
export function normalizeEncodingArtifacts(value: string): string {
  let result = value;
  for (const [pattern, replacement] of MOJIBAKE_MAP) {
    result = result.replace(pattern, replacement);
  }
  result = result
    .replace(BOM, '')
    .replace(ZERO_WIDTH, '')
    .replace(BIDI, '')
    .replace(OTHER_ARTIFACTS, ' ')
    .replace(/[\r\n\t]+/g, ' ');
  result = toHalfWidthAscii(result);
  return result.replace(/\s{2,}/g, ' ').trim();
}

/** Alias kept for compatibility with the baseline document parser. */
export const stripInvisibleCharacters = (value: string): string =>
  value.replace(BOM, '').replace(ZERO_WIDTH, '').replace(BIDI, '');
