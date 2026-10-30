/**
 * Single documented entry point for the content pipeline.
 *
 *   loadCorpus (loader.ts)        -> LoadedDocument[]
 *   parseDocument (parser.ts)     -> ParsedDocument
 *   classifyDocument (classifier.ts) -> Classification
 *   buildContentIndex (index.ts)  -> ContentIndex
 *
 * Each stage has explicit inputs and outputs and can be used independently;
 * `runContentPipeline` wires them together with shared boundary checks.
 */

import { assertNonEmptyString, assertPlainObject } from '../utils/errors.ts';
import { classifyDocument, type ClassifierOptions } from './classifier.ts';
import { buildContentIndex, validateContentIndex, type IndexedDocumentPair } from './index.ts';
import { loadCorpus, type LoadOptions } from './loader.ts';
import { parseDocument, type ParseOptions } from './parser.ts';
import type { ContentIndex } from './types.ts';

export interface ContentPipelineOptions extends LoadOptions, ParseOptions, ClassifierOptions {
  /** Repository-relative corpus path recorded in the generated index. */
  corpusRootLabel?: string;
}

export interface ContentPipelineResult {
  /** Final aggregated index artifact. */
  index: ContentIndex;
  /** Per-document intermediate results for inspection or downstream use. */
  pairs: IndexedDocumentPair[];
  /** Sum of UTF-8 byte lengths of loaded documents. */
  totalBytes: number;
}

function validatePipelineOptions(options: ContentPipelineOptions): void {
  assertPlainObject(options, 'Content pipeline options');
  if (options.corpusRootLabel !== undefined) {
    assertNonEmptyString(options.corpusRootLabel, 'Content pipeline options.corpusRootLabel');
  }
}

/**
 * Run the complete content pipeline against `corpusRoot`.
 * Stage failures propagate as typed CatalogError / ValidationError instances.
 */
export async function runContentPipeline(
  corpusRoot: string,
  options: ContentPipelineOptions = {},
): Promise<ContentPipelineResult> {
  assertNonEmptyString(corpusRoot, 'corpusRoot');
  validatePipelineOptions(options);

  // Stage 1: load raw documents.
  const loaded = await loadCorpus(corpusRoot, options);

  // Stages 2 & 3: parse and classify each document in deterministic order.
  const pairs: IndexedDocumentPair[] = [];
  for (const document of loaded.documents) {
    const parsed = parseDocument(document, options);
    const classification = classifyDocument(parsed, options);
    pairs.push({ document: parsed, classification });
  }

  // Stage 4: aggregate into a validated index.
  const index = buildContentIndex(pairs, { corpusRoot: options.corpusRootLabel ?? corpusRoot });
  validateContentIndex(index);

  return { index, pairs, totalBytes: loaded.totalBytes };
}
