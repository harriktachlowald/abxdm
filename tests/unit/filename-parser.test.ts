import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  detectEncodingArtifacts,
  hasInvisibleCharacters,
  isValidCalendarDate,
  normalizeChineseTitle,
  normalizeDate,
  normalizeEncodingArtifacts,
  parseBodyUpdateDate,
  parseDate,
  stripInvisibleCharacters,
  toHalfWidthAscii,
} from '../../src/utils/filename-parser/index.ts';
import { ValidationError } from '../../src/utils/errors.ts';

describe('filename parsing primitives', () => {
  it('detects and reports encoding artifacts', () => {
    const sample = '\uFEFFＡ\u200B\u202E中\u00A0';
    assert.equal(hasInvisibleCharacters(sample), true);
    assert.equal(hasInvisibleCharacters('普通标题.md'), false);
    assert.deepEqual(detectEncodingArtifacts(sample), {
      bom: 1,
      zeroWidth: 1,
      bidi: 1,
      fullWidth: 1,
      other: 1,
    });
  });

  it('normalizes full-width ASCII, mojibake and invisible characters while preserving CJK', () => {
    assert.equal(toHalfWidthAscii('ＡＢ１２３：'), 'AB123:');
    assert.equal(normalizeEncodingArtifacts('\uFEFF2\u200B026\u2060ＡＢ　中\uFFFD文'), '2026AB 中 文');
    assert.equal(normalizeEncodingArtifacts('Ã© Ã¨'), 'é è');
    assert.equal(stripInvisibleCharacters('\uFEFFa\u202Eb\u200Bc'), 'abc');
  });

  it('normalizes Chinese titles, sections, publishers and years', () => {
    const result = normalizeChineseTitle('2026 抖音标准告知10分快\uFEFF3单双倍投揽--国华财经');
    assert.equal(result.year, 2026);
    assert.equal(result.title, '抖音标准告知10分快3单双倍投揽');
    assert.equal(result.category, '抖音标准告知10分快3单双倍投揽');
    assert.equal(result.source, '国华财经');
    assert.equal(result.hasInvisibleCharacters, true);
    assert.equal(result.hadEncodingArtifacts, true);
  });

  it('uses the final "--" separator and supports full-width section separators', () => {
    const result = normalizeChineseTitle('2026变化解读｜彩票1分快3app--全球观察--分站');
    assert.equal(result.section === undefined, true);
    assert.equal(result.source, '分站');
    assert.equal(result.category, '变化解读');
    assert.equal(result.title, '变化解读｜彩票1分快3app--全球观察');
    assert.equal(normalizeChineseTitle('2026科普：入门 -- ').source, null);
  });

  it('rejects empty or title-less filename stems', () => {
    assert.throws(() => normalizeChineseTitle(''), ValidationError);
    assert.throws(() => normalizeChineseTitle('   '), ValidationError);
    assert.throws(() => normalizeChineseTitle('2024--仅来源'), ValidationError);
  });

  it('validates calendar dates without rollover', () => {
    assert.equal(isValidCalendarDate(2024, 2, 29), true);
    assert.equal(isValidCalendarDate(2026, 2, 29), false);
    assert.equal(isValidCalendarDate(2026, 4, 31), false);
    assert.equal(isValidCalendarDate(1899, 12, 31), false);
    assert.equal(isValidCalendarDate(2026, 13, 1), false);
  });

  it('parses Chinese, separated and compact date formats', () => {
    assert.deepEqual(parseDate('2026年09月06日15时28分20秒'), {
      date: '2026-09-06',
      raw: '2026年09月06日15时28分20秒',
    });
    assert.equal(normalizeDate('发布日期 2026.9.6'), '2026-09-06');
    assert.equal(normalizeDate('20260906'), '2026-09-06');
    assert.equal(normalizeDate('2026-02-30'), null);
    assert.equal(normalizeDate('无日期'), null);
  });

  it('extracts the body 更新时间 timestamp', () => {
    assert.deepEqual(parseBodyUpdateDate('正文\n更新时间：2024年03月05日10时20分30秒\n'), {
      date: '2024-03-05',
      raw: '2024年03月05日10时20分30秒',
    });
    assert.equal(parseBodyUpdateDate('更新时间：2026年02月30日'), null);
    assert.equal(parseBodyUpdateDate('没有时间戳'), null);
  });
});
