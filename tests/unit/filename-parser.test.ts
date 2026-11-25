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
