/**
 * Derive normalized front-matter metadata from legacy corpus filenames and content.
 */

import { ValidationError, assertNonEmptyString } from '../../utils/errors.ts';
import { normalizeDate, parseBodyUpdateDate, parseDate } from '../../utils/filename-parser/date.ts';
import { normalizeChineseTitle } from '../../utils/filename-parser/title.ts';
import { buildSlug } from './slug.ts';
import {
  validateFrontMatter,
  type FrontMatter,
  type FrontMatterStatus,
} from './schema.ts';

export interface BuildFrontMatterOptions {
  /** Full Markdown document content, used to extract the 更新时间 timestamp. */
  content?: string;
  /** Fallback date when neither filename nor body contains a usable date. */
  fallbackDate?: string;
  /** Lifecycle status; defaults to 'raw'. */
  status?: FrontMatterStatus;
  /** Explicit slug override for callers managing custom identifiers. */
  slug?: string;
}
