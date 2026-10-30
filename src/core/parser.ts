/**
 * Content pipeline stage 2: parse loaded Markdown into normalized documents.
 *
 * Input: LoadedDocument (from loader.ts).
 * Output: ParsedDocument with filename metadata, optional front-matter,
 *         cleaned body, body date and normalized external links.
 * Pure transformation: no filesystem access.
 */

import { assertNonEmptyString, assertPlainObject, ValidationError } from '../utils/errors.ts';
import { normalizeEncodingArtifacts } from '../utils/filename-parser/encoding.ts';
import { parseBodyUpdateDate } from '../utils/filename-parser/date.ts';
import { parseDocumentName } from './document.ts';
import { parseFrontMatter } from './metadata/schema.ts';
import type { LoadedDocument, ParsedDocument } from './types.ts';

export interface ParseOptions {
  /** Maximum allowed body length in characters; defaults to 1,000,000. */
  maxBodyLength?: number;
  /** When true, reject documents that do not begin with front-matter. */
  requireFrontMatter?: boolean;
}

const DEFAULT_MAX_BODY_LENGTH = 1_000_000;
