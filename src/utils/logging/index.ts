/**
 * Structured, actionable logging for validation and pipeline failures.
 *
 * Logs are emitted to stderr only (stdout stays reserved for CLI results) and
 * use a `[CODE] message (key=value ...)` format consistent with error codes.
 */

import { CatalogError, toCatalogError, type ErrorContext } from '../errors.ts';

export type LogLevel = 'error' | 'warn' | 'info';

export interface Logger {
  error(error: unknown, context?: ErrorContext): void;
  warn(message: string, context?: ErrorContext): void;
  info(message: string, context?: ErrorContext): void;
}

export interface LoggerOptions {
  /** Minimum level to emit. Defaults to 'warn'. */
  level?: LogLevel;
  /** Sink for formatted lines. Defaults to process.stderr.write. */
  write?: (line: string) => void;
  /** Prefix each line with a stage tag, e.g. "parser". */
  scope?: string;
}

const LEVEL_ORDER: Record<LogLevel, number> = { error: 0, warn: 1, info: 2 };

function formatContext(context: ErrorContext): string {
  const entries = Object.entries(context)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}=${String(value)}`);
  return entries.length > 0 ? ` (${entries.join(' ')})` : '';
}
