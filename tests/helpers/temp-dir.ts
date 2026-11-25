/** Isolated temporary workspace helpers shared by unit tests. */

import { cp, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURES_DIR = path.join(TESTS_DIR, 'fixtures');
export const FIXTURE_CORPUS_DIR = path.join(FIXTURES_DIR, 'corpus');
export const FIXTURE_MANIFEST = path.join(FIXTURES_DIR, 'manifest-valid.json');
export const CLI_SCRIPT = path.resolve(TESTS_DIR, '..', 'scripts', 'build-catalog.ts');

export async function withTempDir<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'abxdm-test-'));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function copyFixtureCorpus(targetDir: string): Promise<string> {
  await cp(FIXTURE_CORPUS_DIR, targetDir, { recursive: true });
  return targetDir;
}
