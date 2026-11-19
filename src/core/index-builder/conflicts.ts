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

export function resolveConflicts<T extends ResolvableRecord>(
  input: readonly T[],
  options: ResolveOptions = {},
): ResolutionResult<T> {
  if (!Array.isArray(input)) {
    throw new ValidationError('Conflict resolution input must be an array');
  }
  assertPlainObject(options, 'Conflict resolution options');
  const policy = options.policy ?? 'first-wins';
  if (!CONFLICT_POLICIES.includes(policy)) {
    throw new ValidationError(`Invalid conflict policy: ${String(policy)}`);
  }

  for (const [index, record] of input.entries()) {
    assertPlainObject(record, `Conflict resolution record at index ${index}`);
    if (typeof record.path !== 'string' || record.path.length === 0
      || typeof record.filename !== 'string' || record.filename.length === 0
      || typeof record.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(record.sha256)) {
      throw new ValidationError(`Invalid conflict resolution record at index ${index}`);
    }
  }

  const sorted = [...input].sort(compareRecords);
  const byPath = new Map<string, T[]>();
  for (const record of sorted) {
    const group = byPath.get(record.path) ?? [];
    group.push(record);
    byPath.set(record.path, group);
  }

  const kept: T[] = [];
  const conflicts: ConflictRecord[] = [];
  let dropped = 0;

  for (const [pathValue, group] of [...byPath.entries()].sort(([a], [b]) => compareText(a, b))) {
    const ids = group.map((record) => record.id ?? deriveStableId(record));
    const sha256s = group.map((record) => record.sha256);
    if (group.length === 1) {
      kept.push({ ...group[0], id: ids[0] });
      continue;
    }
    if (policy === 'error') {
      throw new ValidationError(`Duplicate document path with policy=error: ${pathValue}`, {
        path: pathValue,
        count: group.length,
      });
    }
    const selectedIndex = policy === 'last-wins' ? group.length - 1 : 0;
    const resolution = policy === 'last-wins' ? 'kept-last' : 'kept-first';
    kept.push({ ...group[selectedIndex], id: ids[selectedIndex] });
    dropped += group.length - 1;
    conflicts.push({
      kind: 'duplicate-path',
      path: pathValue,
      ids,
      sha256s,
      resolution,
      keptId: ids[selectedIndex],
    });
  }

  // Detect stable-ID collisions among distinct surviving paths and suffix deterministically.
  const idCounts = new Map<string, number>();
  for (const record of kept) {
    const base = record.id ?? deriveStableId(record);
    const count = (idCounts.get(base) ?? 0) + 1;
    idCounts.set(base, count);
    const finalId = count === 1 ? base : `${base}-${count}`;
    record.id = finalId;
    if (count > 1) {
      conflicts.push({
        kind: 'id-collision',
        path: record.path,
        ids: Array.from({ length: count }, (_, i) => (i === count - 1 ? finalId : `${base}-${i + 1}`)),
        sha256s: [record.sha256],
        resolution: 'renamed',
        keptId: finalId,
      });
    }
  }

  conflicts.sort((a, b) => compareText(a.path, b.path) || compareText(a.kind, b.kind));
  return { records: kept, conflicts, dropped };
}
