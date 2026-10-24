#!/usr/bin/env node
/**
 * Generate the structured content index via the single pipeline entry point.
 *
 * Usage: node scripts/build-content-index.ts [--root DIR] [--out FILE] [--compact] [--help]
 */

import path from 'node:path';
import { runContentPipeline } from '../src/core/pipeline.ts';
import { validateContentIndex } from '../src/core/index.ts';
import { CatalogError, assertNonEmptyString } from '../src/utils/errors.ts';
import { writeJsonFile } from '../src/utils/fs.ts';

interface CliOptions {
  root: string;
  out: string;
  pretty: boolean;
  help: boolean;
}
