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

