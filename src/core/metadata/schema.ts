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
