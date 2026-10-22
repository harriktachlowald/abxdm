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
export function extractFilenameStem(filename: string): string {
  assertNonEmptyString(filename, 'filename');
  if (!filename.toLowerCase().endsWith('.md')) {
    throw new ValidationError(`Expected a .md filename, received: ${filename}`);
  }
  if (filename.includes('/') || filename.includes('\\') || filename.includes('\0')) {
    throw new ValidationError(`Filename must not contain path separators: ${filename}`);
  }
  return filename.slice(0, -3);
}

/** Choose the authoritative document date with explicit precedence. */
export function resolveDocumentDate(options: {
  filename: string;
  content?: string;
  fallbackDate?: string;
}): { date: string | null; filenameDate: string | null; bodyDate: string | null } {
  const stem = extractFilenameStem(options.filename);
  const filenameDate = parseDate(stem)?.date ?? null;
  const bodyDate = options.content ? parseBodyUpdateDate(options.content)?.date ?? normalizeDate(options.content) : null;
  const date = bodyDate ?? filenameDate ?? (options.fallbackDate ? normalizeDate(options.fallbackDate) : null);
  return { date, filenameDate, bodyDate };
}

/**
 * Normalize a legacy filename (and optionally its body) into validated front-matter.
 * Throws ValidationError when required fields cannot be recovered.
 */
export function deriveFrontMatter(
  filename: string,
  options: BuildFrontMatterOptions = {},
): DerivedFrontMatter {
  const stem = extractFilenameStem(filename);
  const normalized = normalizeChineseTitle(stem);
  if (!normalized.title || !normalized.category || !normalized.source) {
    throw new ValidationError(`Cannot recover required front-matter fields from: ${filename}`);
  }

  const { date, filenameDate, bodyDate } = resolveDocumentDate({
    filename,
    content: options.content,
    fallbackDate: options.fallbackDate,
  });
  if (date === null) {
    throw new ValidationError(`No valid date found for: ${filename}`);
  }

  const metadata = validateFrontMatter({
    title: normalized.title,
    category: normalized.category,
    source: normalized.source,
    slug: options.slug ?? buildSlug({
      title: normalized.title,
      category: normalized.category,
      source: normalized.source,
      year: normalized.year,
      date,
    }),
    date,
    status: options.status ?? DEFAULT_STATUS,
  });

  return {
    metadata,
    filename,
    bodyDate,
    filenameDate,
    hadEncodingArtifacts: normalized.hadEncodingArtifacts,
    year: normalized.year,
  };
}
