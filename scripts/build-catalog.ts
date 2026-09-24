#!/usr/bin/env node
/**
 * Build the baseline catalog manifest for docs/content/raw.
 *
 * Usage: node scripts/build-catalog.ts [--root DIR] [--out FILE] [--compact] [--help]
 */

import path from 'node:path';
import { buildCatalog, loadCatalog, validateCatalog } from '../src/core/catalog.ts';
import { CatalogError, assertNonEmptyString } from '../src/utils/errors.ts';

interface CliOptions {
  root: string;
  out: string;
  pretty: boolean;
  help: boolean;
}

const DEFAULT_ROOT = 'docs/content/raw';
const DEFAULT_OUT = 'docs/content/catalog.json';

function parseArguments(argv: string[]): CliOptions {
  const options: CliOptions = {
    root: DEFAULT_ROOT,
    out: DEFAULT_OUT,
    pretty: true,
    help: false,
  };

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
    'Build the raw Markdown corpus catalog.',
    '',
    'Usage: node scripts/build-catalog.ts [options]',
    '',
    'Options:',
    `  --root DIR    Corpus directory (default: ${DEFAULT_ROOT})`,
    `  --out FILE    Output manifest path (default: ${DEFAULT_OUT})`,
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

  const catalog = await buildCatalog(options.root, { generatedAt: new Date().toISOString() });
  validateCatalog(catalog);
  const outPath = path.resolve(options.out);
  const { writeJsonFile } = await import('../src/utils/fs.ts');
  await writeJsonFile(outPath, catalog, options.pretty);

  const reloaded = await loadCatalog(outPath);
  validateCatalog(reloaded);
  process.stdout.write(`Catalog written to ${options.out}: ${reloaded.count} documents\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof CatalogError ? error.code : 'UNEXPECTED_ERROR';
  process.stderr.write(`[${code}] ${message}\n`);
  process.exitCode = 1;
});
