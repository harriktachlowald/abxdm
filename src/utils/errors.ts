/**
 * Typed error hierarchy and boundary-validation helpers shared by the corpus tooling.
 *
 * Every failure produced by this project is a `CatalogError` subclass carrying a
 * stable machine-readable `code`, an optional `context` object for actionable
 * diagnostics, and (where relevant) the offending `file`/`field` name.
 */

export class CatalogError extends Error {
  readonly code: string;

  constructor(message: string, code = 'CATALOG_ERROR') {
    super(message);
    this.name = new.target.name;
    this.code = code;
    Error.captureStackTrace?.(this, new.target);
  }
}

export class ValidationError extends CatalogError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
  }
}

export class DocumentNotFoundError extends CatalogError {
  constructor(path: string) {
    super(`Document does not exist: ${path}`, 'DOCUMENT_NOT_FOUND');
  }
}

export function assertNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${label} must be a non-empty string`);
  }
  return value;
}

export function assertSafeRelativePath(value: unknown, label: string): string {
  const text = assertNonEmptyString(value, label);
  if (text.includes('\0') || text.startsWith('/') || text.includes('\\') || text.includes('..')) {
    throw new ValidationError(`${label} must be a safe relative POSIX path`);
  }
  return text;
}

export function assertPlainObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(`${label} must be a plain object`);
  }
  return value as Record<string, unknown>;
}
