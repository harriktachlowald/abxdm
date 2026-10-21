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

function toIsoDate(yearText: string, monthText: string, dayText: string): string | null {
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!isValidCalendarDate(year, month, day)) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function matchDate(value: string): ParsedDate | null {
  const patterns = [CHINESE_DATETIME, SEPARATED_DATE, COMPACT_DATE];
  for (const pattern of patterns) {
    const match = pattern.exec(value);
    if (!match) {
      continue;
    }
    const date = toIsoDate(match[1], match[2], match[3]);
    if (date !== null) {
      return { date, raw: match[0] };
    }
    return null;
  }
  return null;
}

/**
 * Extract the first valid calendar date from a string.
 * Invalid dates (e.g. 2026-02-30) return null instead of rolling over.
 */
export function normalizeDate(value: string): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  return matchDate(normalizeEncodingArtifacts(value))?.date ?? null;
}

/** Parse a date and return both the normalized date and the matched source text. */
export function parseDate(value: string): ParsedDate | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  return matchDate(normalizeEncodingArtifacts(value));
}

/**
 * Extract the "更新时间：YYYY年MM月DD日HH时MM分SS秒" timestamp commonly
 * found at the end of raw corpus documents.
 */
export function parseBodyUpdateDate(content: string): ParsedDate | null {
  if (typeof content !== 'string') {
    return null;
  }
  const label = BODY_UPDATE_LABEL.exec(content);
  if (!label) {
    return null;
  }
  const match = CHINESE_DATETIME.exec(label[1]);
  if (!match) {
    return null;
  }
  const date = toIsoDate(match[1], match[2], match[3]);
  return date === null ? null : { date, raw: match[0] };
}
