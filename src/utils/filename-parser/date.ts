/**
 * Date extraction and normalization for legacy Chinese corpus dates.
 */

import { normalizeEncodingArtifacts } from './encoding.ts';

/** Chinese formatted date+time, e.g. "2026年09月06日15时28分20秒". */
const CHINESE_DATETIME = /(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2})\s*时(?:\s*(\d{1,2})\s*分(?:\s*(\d{1,2})\s*秒)?)?)?/;
/** ISO-like date or datetime with -, / or . separators. */
const SEPARATED_DATE = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s]\d{1,2}:\d{1,2}(?::\d{1,2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?/;
/** Compact YYYYMMDD date. */
const COMPACT_DATE = /(?<!\d)(\d{4})(\d{2})(\d{2})(?!\d)/;
const BODY_UPDATE_LABEL = /更新时间\s*[:：]\s*(.+)/;

export interface ParsedDate {
  /** Normalized ISO calendar date (YYYY-MM-DD). */
  date: string;
  /** Matched raw date text before normalization. */
  raw: string;
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

