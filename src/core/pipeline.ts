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

