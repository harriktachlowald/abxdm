import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadCatalog } from '../../src/core/catalog.ts';
import { FIXTURE_CORPUS_DIR, FIXTURE_MANIFEST, FIXTURES_DIR, withTempDir } from '../helpers/temp-dir.ts';

describe('test harness fixtures', () => {
  it('ships a deterministic corpus with Markdown, invisible characters and front-matter', async () => {
    const entries = (await readdir(FIXTURE_CORPUS_DIR)).sort();
    assert.equal(entries.length, 5);
    assert.ok(entries.includes('ignore.txt'));
    assert.ok(entries.some((name) => name.includes('\uFEFF')));
    const frontMatterFile = entries.find((name) => name.includes('变化解读'));
    assert.ok(frontMatterFile);
    assert.match(await readFile(path.join(FIXTURE_CORPUS_DIR, frontMatterFile), 'utf8'), /^---\n/);
  });

  it('provides a valid manifest matching the fixture corpus', async () => {
    const manifest = await loadCatalog(FIXTURE_MANIFEST);
    assert.equal(manifest.count, 4);
    assert.deepEqual(manifest.publishers, ['全球观察', '国华财经', '资金财经']);
    assert.deepEqual(manifest.years, [2024, 2026]);
    assert.equal(manifest.documents.every((doc) => doc.path.startsWith('tests/fixtures/corpus/')), true);
  });

  it('provides an invalid manifest for validation failure cases', async () => {
    const raw = JSON.parse(await readFile(path.join(FIXTURES_DIR, 'manifest-invalid.json'), 'utf8'));
    assert.equal(raw.schemaVersion, 2);
    assert.equal(raw.documents[0].id, 'not-a-stable-id');
  });

  it('creates and cleans up isolated temporary directories', async () => {
    let created = '';
    await withTempDir(async (dir) => {
      created = dir;
      assert.ok(path.isAbsolute(dir));
    });
    await assert.rejects(() => readFile(created));
  });
});
