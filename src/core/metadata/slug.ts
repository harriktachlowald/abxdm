/**
 * Deterministic ASCII slug generation for normalized corpus documents.
 */

import { createHash } from 'node:crypto';
import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';

const ASCII_WORD = /[a-z0-9]+/g;
const MAX_SEGMENT_LENGTH = 40;
const HASH_LENGTH = 8;
