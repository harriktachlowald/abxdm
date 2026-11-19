/**
 * Deterministic duplicate and conflict resolution for document collections.
 */

import { ValidationError, assertPlainObject } from '../../utils/errors.ts';
import { compareText, deriveStableId } from './stable-id.ts';

export type ConflictPolicy = 'first-wins' | 'last-wins' | 'error';

export const CONFLICT_POLICIES: readonly ConflictPolicy[] = ['first-wins', 'last-wins', 'error'];

export interface ConflictRecord {
  /** 'duplicate-path' when identical paths collide, 'id-collision' for hash collisions. */
  kind: 'duplicate-path' | 'id-collision';
  /** Path shared by the conflicting records. */
  path: string;
  /** Stable IDs of every involved record in deterministic order. */
  ids: string[];
  /** SHA-256 digests of every involved record in deterministic order. */
  sha256s: string[];
  /** Resolution applied to this conflict. */
  resolution: 'kept-first' | 'kept-last' | 'renamed' | 'rejected';
  /** Final ID assigned to the surviving record. */
  keptId: string;
}

export interface ResolvableRecord {
  id?: string;
  path: string;
  filename: string;
  sha256: string;
  [key: string]: unknown;
}

export interface ResolveOptions {
  policy?: ConflictPolicy;
}

export interface ResolutionResult<T extends ResolvableRecord> {
  /** Surviving records in deterministic sorted order with resolved stable IDs. */
  records: T[];
  /** Every detected conflict, in deterministic order. */
  conflicts: ConflictRecord[];
  /** Number of discarded duplicate records. */
  dropped: number;
}

function compareRecords(a: ResolvableRecord, b: ResolvableRecord): number {
  return compareText(a.path, b.path)
    || compareText(a.sha256, b.sha256)
    || compareText(a.filename, b.filename);
}

