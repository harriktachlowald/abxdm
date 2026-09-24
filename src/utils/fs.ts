/**
 * Filesystem helpers with strict path containment and UTF-8 handling.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CatalogError, DocumentNotFoundError, assertNonEmptyString } from './errors.ts';

export interface MarkdownFile {
  /** File name including the .md extension. */
  filename: string;
  /** Path relative to the corpus root, using forward slashes. */
  relativePath: string;
  /** Absolute path on disk. */
  absolutePath: string;
}

export function resolveContainedPath(root: string, relativePath: string): string {
  assertNonEmptyString(root, 'root');
  assertNonEmptyString(relativePath, 'relativePath');
  const absoluteRoot = path.resolve(root);
  const absoluteTarget = path.resolve(absoluteRoot, relativePath);
  const rootWithSeparator = absoluteRoot.endsWith(path.sep) ? absoluteRoot : absoluteRoot + path.sep;
  if (absoluteTarget !== absoluteRoot && !absoluteTarget.startsWith(rootWithSeparator)) {
    throw new CatalogError(`Path escapes corpus root: ${relativePath}`, 'PATH_ESCAPE');
  }
  return absoluteTarget;
}

export async function ensureDirectory(dir: string): Promise<void> {
  assertNonEmptyString(dir, 'dir');
  await fs.mkdir(dir, { recursive: true });
}

export async function listMarkdownFiles(corpusRoot: string): Promise<MarkdownFile[]> {
  assertNonEmptyString(corpusRoot, 'corpusRoot');
  const absoluteRoot = path.resolve(corpusRoot);
  let entries: string[];
  try {
    const dirents = await fs.readdir(absoluteRoot, { withFileTypes: true });
    entries = dirents
      .filter((item) => item.isFile() && item.name.toLowerCase().endsWith('.md'))
      .map((item) => item.name)
      .sort((a, b) => a.localeCompare(b, 'zh-CN'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new DocumentNotFoundError(absoluteRoot);
    }
    throw error;
  }

  return entries.map((filename) => ({
    filename,
    relativePath: filename,
    absolutePath: resolveContainedPath(absoluteRoot, filename),
  }));
}

export async function readUtf8File(absolutePath: string): Promise<string> {
  assertNonEmptyString(absolutePath, 'absolutePath');
  try {
    return await fs.readFile(absolutePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new DocumentNotFoundError(absolutePath);
    }
    throw error;
  }
}

export async function readJsonFile(absolutePath: string): Promise<string> {
  return readUtf8File(absolutePath);
}

export function sha256(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function writeJsonFile(absolutePath: string, data: unknown, pretty = true): Promise<void> {
  assertNonEmptyString(absolutePath, 'absolutePath');
  const serialized = JSON.stringify(data, null, pretty ? 2 : 0) + '\n';
  await ensureDirectory(path.dirname(absolutePath));
  await fs.writeFile(absolutePath, serialized, 'utf8');
}
