/**
 * Deterministic ASCII slug generation for normalized corpus documents.
 */

import { createHash } from 'node:crypto';
import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';

const ASCII_WORD = /[a-z0-9]+/g;
const MAX_SEGMENT_LENGTH = 40;
const HASH_LENGTH = 8;

/**
 * Build a stable ASCII slug from title/category/source/year/date fields.
 * Chinese titles do not map to ASCII, so a short digest of the normalized
 * source text is appended to keep slugs readable and collision-resistant.
 */
