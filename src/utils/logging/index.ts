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

