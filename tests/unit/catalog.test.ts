import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CATALOG_SCHEMA_VERSION,
  buildCatalog,
  loadCatalog,
  validateCatalog,
} from '../../src/core/catalog.ts';
import { CatalogError, ValidationError } from '../../src/utils/errors.ts';

async function withTempDir(fn: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'abxdm-catalog-'));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe('catalog', () => {
  it('builds a valid manifest from a temporary corpus', async () => {
    await withTempDir(async (dir) => {
      const corpus = path.join(dir, 'raw');
      await mkdir(corpus, { recursive: true });
      await writeFile(path.join(corpus, '2026必读攻略：彩票计划导师骗局--北美财经.md'), 'body A', 'utf8');
      await writeFile(path.join(corpus, '2026本周速览：大小单双最精准的公式--影视财经.md'), 'body B', 'utf8');
      await writeFile(path.join(corpus, 'ignore.txt'), 'ignored', 'utf8');

      const manifest = await buildCatalog(corpus, { corpusRoot: 'docs/content/raw', generatedAt: '2026-10-21T00:00:00.000Z' });
      const validated = validateCatalog(manifest);
      assert.equal(validated.schemaVersion, CATALOG_SCHEMA_VERSION);
      assert.equal(validated.count, 2);
      assert.equal(validated.uniqueSha256, 2);
      assert.equal(validated.corpusRoot, 'docs/content/raw');
      assert.deepEqual(validated.publishers, ['北美财经', '影视财经']);
      assert.deepEqual(validated.years, [2026]);

      const out = path.join(dir, 'catalog.json');
      const { writeJsonFile } = await import('../../src/utils/fs.ts');
      await writeJsonFile(out, validated);
      assert.deepEqual(await loadCatalog(out), validated);
    });
  });

  it('throws a typed error for missing corpus or manifest', async () => {
    await withTempDir(async (dir) => {
      await assert.rejects(() => buildCatalog(path.join(dir, 'missing')), (error: unknown) =>
        error instanceof CatalogError && error.code === 'DOCUMENT_NOT_FOUND',
      );
      await assert.rejects(() => loadCatalog(path.join(dir, 'missing.json')), (error: unknown) =>
        error instanceof CatalogError && error.code === 'CATALOG_NOT_FOUND',
      );
    });
  });

  it('rejects malformed JSON and invalid manifests', async () => {
    await withTempDir(async (dir) => {
      const broken = path.join(dir, 'broken.json');
      await writeFile(broken, '{not json', 'utf8');
      await assert.rejects(() => loadCatalog(broken), (error: unknown) =>
        error instanceof CatalogError && error.code === 'INVALID_JSON',
      );
    });

    assert.throws(() => validateCatalog(null), ValidationError);
    assert.throws(() => validateCatalog({ schemaVersion: 99 }), ValidationError);
    assert.throws(() => validateCatalog({
      schemaVersion: 1,
      generatedAt: null,
      corpusRoot: 'raw',
      count: 2,
      uniqueSha256: 1,
      publishers: [],
      years: [],
      documents: [],
    }), ValidationError);
  });
});
