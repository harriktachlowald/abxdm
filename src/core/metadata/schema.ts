/**
 * Front-matter schema definition and validation for normalized Markdown documents.
 */

import { ValidationError, assertPlainObject } from '../../utils/errors.ts';
import { isValidCalendarDate } from '../../utils/filename-parser/date.ts';

export const FRONT_MATTER_STATUSES = ['raw', 'draft', 'reviewed', 'published', 'archived'] as const;
export type FrontMatterStatus = (typeof FRONT_MATTER_STATUSES)[number];

export interface FrontMatter {
  /** Human-readable headline with legacy artifacts removed. */
  title: string;
  /** Leading section/category label from the legacy filename. */
  category: string;
  /** Publisher/organization suffix from the legacy filename. */
  source: string;
  /** Stable ASCII slug derived from the normalized metadata. */
  slug: string;
  /** ISO-8601 calendar date (YYYY-MM-DD). */
  date: string;
  /** Lifecycle status of the document. */
  status: FrontMatterStatus;
}

export const FRONT_MATTER_FIELDS = ['title', 'category', 'source', 'slug', 'date', 'status'] as const;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SINGLE_LINE_PATTERN = /^[^\r\n]+$/;
const MAX_TITLE_LENGTH = 200;
const MAX_SHORT_FIELD_LENGTH = 80;
const MAX_SLUG_LENGTH = 96;
const MIN_SLUG_LENGTH = 4;
const FRONT_MATTER_DELIMITER = '---';

function requireField(
  record: Record<string, unknown>,
  key: keyof FrontMatter,
  maxLength: number,
): string {
  const value = record[key];
  if (typeof value !== 'string') {
    throw new ValidationError(`Front-matter "${key}" must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ValidationError(`Front-matter "${key}" must not be empty`);
  }
  if (trimmed.length > maxLength) {
    throw new ValidationError(`Front-matter "${key}" exceeds ${maxLength} characters`);
  }
  if (!SINGLE_LINE_PATTERN.test(trimmed)) {
    throw new ValidationError(`Front-matter "${key}" must be a single line`);
  }
  return trimmed;
}

export function validateFrontMatter(input: unknown): FrontMatter {
  const record = assertPlainObject(input, 'Front-matter');
  const allowed = new Set<string>(FRONT_MATTER_FIELDS);
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw new ValidationError(`Unknown front-matter field: ${key}`);
    }
  }

  const title = requireField(record, 'title', MAX_TITLE_LENGTH);
  const category = requireField(record, 'category', MAX_SHORT_FIELD_LENGTH);
  const source = requireField(record, 'source', MAX_SHORT_FIELD_LENGTH);

  const slug = requireField(record, 'slug', MAX_SLUG_LENGTH);
  if (slug.length < MIN_SLUG_LENGTH || !SLUG_PATTERN.test(slug)) {
    throw new ValidationError(`Invalid front-matter slug: ${slug}`);
  }

  const date = requireField(record, 'date', 10);
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!dateMatch || !isValidCalendarDate(Number(dateMatch[1]), Number(dateMatch[2]), Number(dateMatch[3]))) {
    throw new ValidationError(`Invalid front-matter date: ${date}`);
  }

  const status = record.status;
  if (typeof status !== 'string' || !(FRONT_MATTER_STATUSES as readonly string[]).includes(status)) {
    throw new ValidationError(`Invalid front-matter status: ${String(status)}`);
  }

  return { title, category, source, slug, date, status: status as FrontMatterStatus };
}

/** Serialize validated front-matter as a YAML-compatible Markdown header block. */
export function serializeFrontMatter(metadata: FrontMatter): string {
  const valid = validateFrontMatter(metadata);
  return [
    FRONT_MATTER_DELIMITER,
    ...FRONT_MATTER_FIELDS.map((field) => `${field}: ${valid[field]}`),
    FRONT_MATTER_DELIMITER,
  ].join('\n');
}

export interface FrontMatterBlock {
  /** Parsed and validated metadata object. */
  metadata: FrontMatter;
  /** Markdown body following the closing delimiter. */
  body: string;
}

/**
 * Parse a leading "---" fenced front-matter block (flat key: value YAML subset).
 * Returns null when the document does not start with front-matter.
 */
export function parseFrontMatter(content: string): FrontMatterBlock | null {
  if (typeof content !== 'string') {
    throw new ValidationError('Markdown content must be a string');
  }
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith(`${FRONT_MATTER_DELIMITER}\n`)) {
    return null;
  }
  const endIndex = normalized.indexOf(`\n${FRONT_MATTER_DELIMITER}`, FRONT_MATTER_DELIMITER.length + 1);
  if (endIndex === -1) {
    throw new ValidationError('Unterminated front-matter block');
  }
  const rawLines = normalized.slice(FRONT_MATTER_DELIMITER.length + 1, endIndex).split('\n');
  const record: Record<string, unknown> = {};

  for (const [index, line] of rawLines.entries()) {
    if (line.trim().length === 0) {
      continue;
    }
    const match = /^([a-zA-Z][a-zA-Z0-9_]*)\s*:\s*(.*)$/.exec(line);
    if (!match) {
      throw new ValidationError(`Malformed front-matter line ${index + 1}: ${line}`);
    }
    const key = match[1];
    if (key in record) {
      throw new ValidationError(`Duplicate front-matter field: ${key}`);
    }
    record[key] = match[2].trim();
  }

  const metadata = validateFrontMatter(record);
  const bodyStart = endIndex + FRONT_MATTER_DELIMITER.length + 1;
  return { metadata, body: normalized.slice(bodyStart).replace(/^\n/, '') };
}
