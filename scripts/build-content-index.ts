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

const DEFAULT_ROOT = 'docs/content/raw';
const DEFAULT_OUT = 'docs/content/index.json';

function parseArguments(argv: string[]): CliOptions {
  const options: CliOptions = { root: DEFAULT_ROOT, out: DEFAULT_OUT, pretty: true, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      options.help = true;
    } else if (argument === '--compact') {
      options.pretty = false;
    } else if (argument === '--root' || argument === '--out') {
      const value = argv[++index];
      assertNonEmptyString(value, `Missing value for ${argument}`);
      if (argument === '--root') {
        options.root = value;
      } else {
        options.out = value;
      }
    } else {
      throw new CatalogError(`Unknown argument: ${argument}`, 'INVALID_ARGUMENT');
    }
  }
  return options;
}
