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

function printHelp(): void {
  process.stdout.write([
    'Run the content pipeline (load -> parse -> classify -> index).',
    '',
    'Usage: node scripts/build-content-index.ts [options]',
    '',
    'Options:',
    `  --root DIR    Corpus directory (default: ${DEFAULT_ROOT})`,
    `  --out FILE    Output index path (default: ${DEFAULT_OUT})`,
    '  --compact     Write compact JSON instead of pretty-printed JSON',
    '  -h, --help    Show this help message',
    '',
  ].join('\n'));
}

async function main(): Promise<void> {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  const { index } = await runContentPipeline(options.root, {
    corpusRootLabel: options.root.replace(/\\/g, '/'),
  });
  validateContentIndex(index);
  const outPath = path.resolve(options.out);
  await writeJsonFile(outPath, index, options.pretty);
  const classes = index.classes.map((item) => `${item.category}=${item.count}`).join(', ');
  process.stdout.write(`Index written to ${options.out}: ${index.count} documents (${classes})\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof CatalogError ? error.code : 'UNEXPECTED_ERROR';
  process.stderr.write(`[${code}] ${message}\n`);
  process.exitCode = 1;
});
