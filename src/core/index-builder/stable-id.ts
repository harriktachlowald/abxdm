/**
 * Stable, collision-resolved identifiers for catalog and index documents.
 */

import { createHash } from 'node:crypto';
import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';
import { assertNonEmptyString, ValidationError } from '../../utils/errors.ts';

export const STABLE_ID_LENGTH = 12;
const ID_PATTERN = /^[0-9a-f]{12}(?:-[2-9]\d*)?$/;

