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

function validateOptions(options: ParseOptions): { maxBodyLength: number; requireFrontMatter: boolean } {
  assertPlainObject(options, 'Parse options');
  const maxBodyLength = options.maxBodyLength ?? DEFAULT_MAX_BODY_LENGTH;
  if (!Number.isInteger(maxBodyLength) || maxBodyLength <= 0) {
    throw new ValidationError('Parse options.maxBodyLength must be a positive integer');
  }
  if (options.requireFrontMatter !== undefined && typeof options.requireFrontMatter !== 'boolean') {
    throw new ValidationError('Parse options.requireFrontMatter must be a boolean');
  }
  return { maxBodyLength, requireFrontMatter: options.requireFrontMatter ?? false };
}

/** Validate the loader output shape before parsing. */
function assertLoadedDocument(document: LoadedDocument): void {
  assertPlainObject(document, 'Loaded document');
  assertNonEmptyString(document.filename, 'Loaded document.filename');
  assertNonEmptyString(document.path, 'Loaded document.path');
  assertNonEmptyString(document.sha256, 'Loaded document.sha256');
  if (typeof document.content !== 'string') {
    throw new ValidationError('Loaded document.content must be a string');
  }
  if (typeof document.bytes !== 'number' || !Number.isInteger(document.bytes) || document.bytes < 0) {
    throw new ValidationError('Loaded document.bytes must be a non-negative integer');
  }
}

/** Parse one LoadedDocument into its normalized representation. */
export function parseDocument(document: LoadedDocument, options: ParseOptions = {}): ParsedDocument {
  assertLoadedDocument(document);
  const { maxBodyLength, requireFrontMatter } = validateOptions(options);
  const filenameMetadata = parseDocumentName(document.filename);
  const block = parseFrontMatter(document.content);

  if (requireFrontMatter && block === null) {
    throw new ValidationError(`Document is missing front-matter: ${document.filename}`);
  }

  const body = block === null
    ? document.content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
    : block.body;
  if (body.length > maxBodyLength) {
    throw new ValidationError(`Document body exceeds ${maxBodyLength} characters: ${document.filename}`);
  }

  const normalizedBody = normalizeEncodingArtifacts(body);
  const links = extractLinks(body);
  const bodyDate = parseBodyUpdateDate(body)?.date ?? null;

  return {
    id: document.id,
    filename: document.filename,
    path: document.path,
    sha256: document.sha256,
    bytes: document.bytes,
    filenameMetadata: {
      title: filenameMetadata.title,
      section: filenameMetadata.section,
      publisher: filenameMetadata.publisher,
      year: filenameMetadata.year,
      hasInvisibleCharacters: filenameMetadata.hasInvisibleCharacters,
    },
    frontMatter: block?.metadata ?? null,
    body,
    normalizedBody,
    bodyDate,
    links,
  };
}
