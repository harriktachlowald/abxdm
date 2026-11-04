/**
 * Typed error hierarchy and boundary-validation helpers shared by the corpus tooling.
 *
 * Every failure produced by this project is a `CatalogError` subclass carrying a
 * stable machine-readable `code`, an optional `context` object for actionable
 * diagnostics, and (where relevant) the offending `file`/`field` name.
 */

/** Error codes emitted by the corpus pipeline and CLI. */
export const ERROR_CODES = [
  'CATALOG_ERROR',
  'VALIDATION_ERROR',
  'DOCUMENT_NOT_FOUND',
  'CATALOG_NOT_FOUND',
  'PATH_ESCAPE',
  'INVALID_JSON',
  'INVALID_ARGUMENT',
  'EMPTY_BODY',
  'INVALID_UTF8',
  'MALFORMED_FRONT_MATTER',
  'DUPLICATE_SLUG',
  'UNSAFE_PATH_SEGMENT',
  'INVALID_FILE_TYPE',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Structured diagnostic details attached to typed errors. */
export type ErrorContext = Record<string, string | number | boolean | null | undefined>;

/** Base class for all expected, actionable failures. */
export class CatalogError extends Error {
  readonly code: ErrorCode;
  /** Optional file, field or path relevant to the failure. */
  readonly detail?: string;
  /** Structured context suitable for logging or JSON diagnostics. */
  readonly context: ErrorContext;

  constructor(message: string, code: ErrorCode = 'CATALOG_ERROR', context: ErrorContext = {}, detail?: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.context = { ...context };
    this.detail = detail;
    Error.captureStackTrace?.(this, new.target);
  }

  /** Render a single actionable line for stderr / log output. */
  toDiagnosticLine(): string {
    const extras = Object.entries(this.context)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => `${key}=${String(value)}`)
      .join(' ');
    return extras.length > 0 ? `[${this.code}] ${this.message} (${extras})` : `[${this.code}] ${this.message}`;
  }
}

/** Shape, field or value boundary violation. */
export class ValidationError extends CatalogError {
  constructor(message: string, context: ErrorContext = {}, detail?: string) {
    super(message, 'VALIDATION_ERROR', context, detail);
  }
}

/** A required document or corpus directory does not exist. */
export class DocumentNotFoundError extends CatalogError {
  constructor(path: string, context: ErrorContext = {}) {
    super(`Document does not exist: ${path}`, 'DOCUMENT_NOT_FOUND', { path, ...context }, path);
  }
}

/** A catalog manifest file does not exist. */
export class CatalogNotFoundError extends CatalogError {
  constructor(path: string, context: ErrorContext = {}) {
    super(`Catalog manifest does not exist: ${path}`, 'CATALOG_NOT_FOUND', { path, ...context }, path);
  }
}

/** A resolved path would leave the configured corpus root. */
export class PathEscapeError extends CatalogError {
  constructor(relativePath: string, root: string) {
    super(
      `Path escapes corpus root: ${relativePath} (root: ${root})`,
      'PATH_ESCAPE',
      { relativePath, root },
      relativePath,
    );
  }
}

/** JSON input could not be parsed. */
export class InvalidJsonError extends CatalogError {
  constructor(message: string, context: ErrorContext = {}) {
    super(`Failed to parse JSON: ${message}`, 'INVALID_JSON', context);
  }
}

/** CLI argument or option value is invalid. */
export class InvalidArgumentError extends CatalogError {
  constructor(message: string, context: ErrorContext = {}) {
    super(message, 'INVALID_ARGUMENT', context);
  }
}

/** A document body is empty or contains only whitespace/front-matter. */
export class EmptyBodyError extends CatalogError {
  constructor(filename: string, context: ErrorContext = {}) {
    super(`Document body is empty: ${filename}`, 'EMPTY_BODY', { filename, ...context }, filename);
  }
}

/** Input contains invalid UTF-8 byte sequences, lone surrogates or a forbidden BOM. */
export class InvalidUtf8Error extends CatalogError {
  constructor(filename: string, reason: string, context: ErrorContext = {}) {
    super(
      `Invalid UTF-8 content in ${filename}: ${reason}`,
      'INVALID_UTF8',
      { filename, reason, ...context },
      filename,
    );
  }
}

/** A leading front-matter block is malformed, unterminated or fails schema validation. */
export class MalformedFrontMatterError extends CatalogError {
  constructor(filename: string, reason: string, context: ErrorContext = {}) {
    super(
      `Malformed front-matter in ${filename}: ${reason}`,
      'MALFORMED_FRONT_MATTER',
      { filename, reason, ...context },
      filename,
    );
  }
}

/** Two documents resolve to the same canonical slug. */
export class DuplicateSlugError extends CatalogError {
  constructor(slug: string, first: string, second: string) {
    super(
      `Duplicate slug "${slug}" between ${first} and ${second}`,
      'DUPLICATE_SLUG',
      { slug, first, second },
      slug,
    );
  }
}

/** A filename or path segment is empty, absolute, or contains unsafe characters. */
export class UnsafePathSegmentError extends CatalogError {
  constructor(segment: string, reason: string, context: ErrorContext = {}) {
    super(
      `Unsafe path segment "${segment}": ${reason}`,
      'UNSAFE_PATH_SEGMENT',
      { segment, reason, ...context },
      segment,
    );
  }
}

/** Require a non-empty (trimmed) string, returning the original value. */
export function assertNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${label} must be a non-empty string`, { label });
  }
  return value;
}

/** Validate a single POSIX path segment (no separators, dot segments, NUL or control chars). */
export function assertSafePathSegment(value: unknown, label: string): string {
  const text = assertNonEmptyString(value, label);
  if (text === '.' || text === '..') {
    throw new UnsafePathSegmentError(text, 'dot segments are not allowed', { label });
  }
  if (text.includes('/') || text.includes('\\')) {
    throw new UnsafePathSegmentError(text, 'path separators are not allowed', { label });
  }
  if (/[\0-\x1F\x7F]/.test(text)) {
    throw new UnsafePathSegmentError(text, 'control characters are not allowed', { label });
  }
  return text;
}

/** Validate a relative POSIX path with safe segments. */
export function assertSafeRelativePath(value: unknown, label: string): string {
  const text = assertNonEmptyString(value, label);
  if (text.startsWith('/') || text.includes('\0')) {
    throw new UnsafePathSegmentError(text, 'absolute paths and NUL bytes are not allowed', { label });
  }
  const segments = text.replace(/\/+$/, '').split('/').filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new UnsafePathSegmentError(text, 'path has no usable segments', { label });
  }
  for (const segment of segments) {
    assertSafePathSegment(segment, label);
  }
  return text;
}

/** Require a plain (non-array, non-null) object. */
export function assertPlainObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(`${label} must be a plain object`, { label });
  }
  return value as Record<string, unknown>;
}

/** Validate a finite positive integer option. */
export function assertPositiveInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${label} must be a positive integer`, { label });
  }
  return value;
}

/** Convert an unknown thrown value into a typed CatalogError (preserving existing ones). */
export function toCatalogError(error: unknown, fallbackCode: ErrorCode = 'CATALOG_ERROR'): CatalogError {
  if (error instanceof CatalogError) {
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  return new CatalogError(message, fallbackCode);
}
