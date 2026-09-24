import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDocumentRecord,
  parseDocumentName,
  stripInvisibleCharacters,
} from '../../src/core/document.ts';
import { ValidationError } from '../../src/utils/errors.ts';

describe('parseDocumentName', () => {
  it('parses year, headline, section and publisher from a baseline filename', () => {
    const meta = parseDocumentName('2024知识一览：大发倍投5期计划--资金财经.md');
    assert.equal(meta.year, 2024);
    assert.equal(meta.title, '知识一览：大发倍投5期计划');
    assert.equal(meta.section, '知识一览');
    assert.equal(meta.publisher, '资金财经');
    assert.equal(meta.hasInvisibleCharacters, false);
    assert.match(meta.id, /^[0-9a-f]{12}$/);
  });

  it('detects and strips BOM / zero-width characters in filenames', () => {
    const filename = '2026 抖音标准告知10分快\uFEFF3单双倍投揽--国华财经.md';
    const meta = parseDocumentName(filename);
    assert.equal(meta.hasInvisibleCharacters, true);
    assert.equal(meta.title, '抖音标准告知10分快3单双倍投揽');
    assert.equal(meta.publisher, '国华财经');
    assert.equal(stripInvisibleCharacters('\uFEFFa\u200Bb\u2060c'), 'abc');
  });

  it('supports full-width separators and filenames without years or publishers', () => {
    const meta = parseDocumentName('2026变化解读｜彩票1分快3app--全球观察.md');
    assert.equal(meta.section, '变化解读');
    assert.equal(meta.publisher, '全球观察');
    const plain = parseDocumentName('说明文档.md');
    assert.equal(plain.year, null);
    assert.equal(plain.publisher, null);
    assert.equal(plain.title, '说明文档');
  });

  it('rejects invalid filenames', () => {
    assert.throws(() => parseDocumentName(''), ValidationError);
    assert.throws(() => parseDocumentName('notes.txt'), ValidationError);
    assert.throws(() => parseDocumentName('../escape.md'), ValidationError);
    assert.throws(() => parseDocumentName('--publisher.md'), ValidationError);
  });

  it('produces deterministic ids and UTF-8 byte lengths', () => {
    const first = buildDocumentRecord('a.md', 'docs/content/raw', '中文');
    const second = buildDocumentRecord('a.md', 'docs/content/raw', '中文');
    assert.deepEqual(first, second);
    assert.equal(first.path, 'docs/content/raw/a.md');
    assert.equal(first.bytes, 6);
    assert.match(first.sha256, /^[0-9a-f]{64}$/);
  });
});
