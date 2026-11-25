import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  assertNonEmptyString,
  assertPlainObject,
  assertSafeRelativePath,
  UnsafePathSegmentError,
  ValidationError,
} from '../../src/utils/errors.ts';
import { resolveContainedPath, sha256 } from '../../src/utils/fs.ts';

describe('validation helpers', () => {
  it('validates non-empty strings', () => {
    assert.equal(assertNonEmptyString('  ok  ', 'value'), '  ok  ');
    assert.throws(() => assertNonEmptyString('', 'value'), ValidationError);
    assert.throws(() => assertNonEmptyString(42, 'value'), ValidationError);
  });

  it('rejects unsafe relative paths', () => {
    assert.equal(assertSafeRelativePath('docs/content/raw/a.md', 'path'), 'docs/content/raw/a.md');
    assert.throws(() => assertSafeRelativePath('../a.md', 'path'), UnsafePathSegmentError);
    assert.throws(() => assertSafeRelativePath('/abs/a.md', 'path'), UnsafePathSegmentError);
    assert.throws(() => assertSafeRelativePath('dir\\a.md', 'path'), UnsafePathSegmentError);
    assert.throws(() => assertSafeRelativePath('a\0.md', 'path'), UnsafePathSegmentError);
  });

  it('validates plain objects', () => {
    assert.deepEqual(assertPlainObject({ a: 1 }, 'obj'), { a: 1 });
    assert.throws(() => assertPlainObject(null, 'obj'), ValidationError);
    assert.throws(() => assertPlainObject([], 'obj'), ValidationError);
  });

  it('contains resolved paths inside the corpus root', () => {
    const root = path.resolve('docs/content/raw');
    assert.equal(resolveContainedPath(root, 'a.md'), path.join(root, 'a.md'));
    assert.equal(resolveContainedPath(root, '.'), root);
    assert.throws(() => resolveContainedPath(root, '../outside.md'), /Path escapes corpus root/);
  });

  it('computes stable sha256 digests', () => {
    assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    assert.equal(sha256(Buffer.from('abc')), sha256('abc'));
  });
});
