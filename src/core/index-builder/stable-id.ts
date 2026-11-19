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
