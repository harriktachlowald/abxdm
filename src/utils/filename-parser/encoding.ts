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
