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

export interface DerivedFrontMatter {
  /** Validated six-field front-matter object. */
  metadata: FrontMatter;
  /** Original filename preserved for traceability. */
  filename: string;
  /** Date extracted from the document body, when available. */
  bodyDate: string | null;
  /** Date embedded in the filename, when available. */
  filenameDate: string | null;
  /** True when the source filename required encoding cleanup. */
  hadEncodingArtifacts: boolean;
  /** Year prefix detected in the filename, when available. */
  year: number | null;
}

const DEFAULT_STATUS: FrontMatterStatus = 'raw';

/** Strip the trailing .md extension and validate that the filename is a plain basename. */
