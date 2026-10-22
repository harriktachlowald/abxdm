/**
 * Deterministic ASCII slug generation for normalized corpus documents.
 */

import { createHash } from 'node:crypto';
import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';

const ASCII_WORD = /[a-z0-9]+/g;
const MAX_SEGMENT_LENGTH = 40;
const HASH_LENGTH = 8;

/**
 * Build a stable ASCII slug from title/category/source/year/date fields.
 * Chinese titles do not map to ASCII, so a short digest of the normalized
 * source text is appended to keep slugs readable and collision-resistant.
 */
export function buildSlug(parts: {
  title: string;
  category?: string;
  source?: string;
  year?: number | null;
  date?: string;
}): string {
  const segments: string[] = [];
  const prefix = parts.year ?? (parts.date ? Number(parts.date.slice(0, 4)) : null);
  if (prefix !== null && Number.isInteger(prefix)) {
    segments.push(String(prefix));
  }

  const asciiSource = normalizeEncodingArtifacts(`${parts.category ?? ''} ${parts.title} ${parts.source ?? ''}`);
  const words = asciiSource.toLowerCase().match(ASCII_WORD) ?? [];
  let length = 0;
  for (const word of words) {
    if (length + word.length + 1 > MAX_SEGMENT_LENGTH) {
      break;
    }
    segments.push(word);
    length += word.length + 1;
  }

  const digestSource = `${parts.year ?? ''}|${parts.date ?? ''}|${parts.title}|${parts.category ?? ''}|${parts.source ?? ''}`;
  const digest = createHash('sha256').update(digestSource, 'utf8').digest('hex').slice(0, HASH_LENGTH);

  // Deduplicate adjacent identical segments (e.g. category repeated inside title).
  const unique: string[] = [];
  for (const segment of segments) {
    if (unique[unique.length - 1] !== segment) {
      unique.push(segment);
    }
  }
  return [...unique, digest].join('-');
}
