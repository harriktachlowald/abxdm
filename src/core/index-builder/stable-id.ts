/**
 * Stable, collision-resolved identifiers for catalog and index documents.
 */

import { createHash } from 'node:crypto';
import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';
import { assertNonEmptyString, ValidationError } from '../../utils/errors.ts';

export const STABLE_ID_LENGTH = 12;
const ID_PATTERN = /^[0-9a-f]{12}(?:-[2-9]\d*)?$/;

export interface StableIdInput {
  path: string;
  filename: string;
  sha256?: string;
}

/** Deterministic codepoint ordering independent of host ICU locale settings. */
export function compareText(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/**
 * Derive a stable ID from the encoding-normalized relative path and filename.
 * Removing BOM/zero-width/full-width artifacts keeps the ID unchanged when a
 * legacy filename is cleaned, while content digest disambiguates identical names.
 */
export function deriveStableId(input: StableIdInput): string {
  assertNonEmptyString(input.path, 'stable id path');
  assertNonEmptyString(input.filename, 'stable id filename');
  const canonical = [
    normalizeEncodingArtifacts(input.path.replace(/\\/g, '/')),
    normalizeEncodingArtifacts(input.filename),
    input.sha256 ?? '',
  ].join('|');
  return createHash('sha256').update(canonical, 'utf8').digest('hex').slice(0, STABLE_ID_LENGTH);
}

/** Validate a stable ID including its optional collision-suffix form. */
export function assertStableId(value: unknown, label = 'document id'): string {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new ValidationError(`Invalid ${label}: ${String(value)}`, { label });
  }
  return value;
}

/** Allocate unique IDs in sorted order, suffixing collisions deterministically. */
export function allocateStableIds(keys: readonly StableIdInput[]): Map<string, string> {
  const baseToCount = new Map<string, number>();
  const result = new Map<string, string>();
  for (const key of keys) {
    const base = deriveStableId(key);
    const occurrence = (baseToCount.get(base) ?? 0) + 1;
    baseToCount.set(base, occurrence);
    result.set(`${key.path}\0${key.filename}\0${key.sha256 ?? ''}`, occurrence === 1 ? base : `${base}-${occurrence}`);
  }
  return result;
}
