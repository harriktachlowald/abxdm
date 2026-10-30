/**
 * Content pipeline stage 2: parse loaded Markdown into normalized documents.
 *
 * Input: LoadedDocument (from loader.ts).
 * Output: ParsedDocument with filename metadata, optional front-matter,
 *         cleaned body, body date and normalized external links.
 * Pure transformation: no filesystem access.
 */

import { assertNonEmptyString, assertPlainObject, ValidationError } from '../utils/errors.ts';
import { normalizeEncodingArtifacts } from '../utils/filename-parser/encoding.ts';
import { parseBodyUpdateDate } from '../utils/filename-parser/date.ts';
import { parseDocumentName } from './document.ts';
import { parseFrontMatter } from './metadata/schema.ts';
import type { LoadedDocument, ParsedDocument } from './types.ts';

export interface ParseOptions {
  /** Maximum allowed body length in characters; defaults to 1,000,000. */
  maxBodyLength?: number;
  /** When true, reject documents that do not begin with front-matter. */
  requireFrontMatter?: boolean;
}

const DEFAULT_MAX_BODY_LENGTH = 1_000_000;
const HTTP_LINK = /https?:\/\/[^\s<>"')\]]+/gi;
const OBFUSCATED_DOT = /\s*(?:\.|。|【点】|\[dot\]|\(dot\))\s*/gi;
const COMBINED_CHAR = /[\u0300-\u036F]/g;
const URL_TRAILING_PUNCTUATION = /[.,;:!?，。；：！？、]+$/;

/** Extract and normalize HTTP(S) URLs, including underlined/dotted obfuscations. */
export function extractLinks(content: string): string[] {
  if (typeof content !== 'string') {
    throw new ValidationError('Document content must be a string');
  }
  const cleaned = normalizeEncodingArtifacts(content)
    .replace(COMBINED_CHAR, '')
    .replace(/([\w])\u0332/gi, '$1');
  const links = new Set<string>();
  for (const match of cleaned.match(HTTP_LINK) ?? []) {
    const normalized = match
      .replace(OBFUSCATED_DOT, '.')
      .replace(URL_TRAILING_PUNCTUATION, '')
      .toLowerCase();
    if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(normalized)) {
      links.add(normalized);
    }
  }
  return [...links].sort((a, b) => a.localeCompare(b));
}
