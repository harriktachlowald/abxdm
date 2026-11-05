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

/** Create a logger that never throws and keeps failure output actionable. */
export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? 'warn';
  const write = options.write ?? ((line: string) => process.stderr.write(line));
  const scope = options.scope;
  const threshold = LEVEL_ORDER[level];

  const emit = (lineLevel: LogLevel, line: string): void => {
    if (LEVEL_ORDER[lineLevel] > threshold) {
      return;
    }
    const prefixed = scope ? `[${scope}] ${line}` : line;
    write(`${prefixed}\n`);
  };

  return {
    error(error: unknown, context: ErrorContext = {}): void {
      const typed = toCatalogError(error);
      emit('error', `${typed.toDiagnosticLine()}${formatContext(context)}`);
    },
    warn(message: string, context: ErrorContext = {}): void {
      emit('warn', `[WARN] ${message}${formatContext(context)}`);
    },
    info(message: string, context: ErrorContext = {}): void {
      emit('info', `[INFO] ${message}${formatContext(context)}`);
    },
  };
}

/** Default shared logger used by CLI entry points and stage diagnostics. */
export const defaultLogger = createLogger({ level: 'warn', scope: 'abxdm' });

/**
 * Guard a stage operation: log typed errors with stage context and rethrow so
 * callers (and CLI exit codes) retain full failure semantics.
 */
export async function withErrorLogging<T>(
  stage: string,
  operation: () => Promise<T>,
  logger: Logger = defaultLogger,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const typed = toCatalogError(error);
    logger.error(typed, { stage });
    throw typed;
  }
}
