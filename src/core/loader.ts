/**
 * Content pipeline stage 1: load raw Markdown documents from a corpus directory.
 *
 * Input: corpus root directory (string) and optional path/limits.
 * Output: LoadedDocument[] with content, UTF-8 byte length and SHA-256 digest.
 * No parsing or classification is performed here.
 */

import path from 'node:path';
import { assertNonEmptyString, assertPlainObject } from '../utils/errors.ts';
import { listMarkdownFiles, readUtf8File, resolveContainedPath, sha256 } from '../utils/fs.ts';
import { parseDocumentName } from './document.ts';
import type { LoadedDocument } from './types.ts';

