/**
 * Content pipeline stage 3: deterministic classification of parsed documents.
 *
 * Input: ParsedDocument (or normalized text plus links).
 * Output: Classification with bucket, confidence in [0, 1], matched rules and links.
 * Pure function: no filesystem access and no hidden global state.
 */

import { assertNonEmptyString, assertPlainObject } from '../utils/errors.ts';
import type { Classification, ContentClass, ParsedDocument } from './types.ts';

export interface ClassifierRule {
  /** Stable identifier reported in Classification.rules. */
  id: string;
  /** Bucket assigned when this rule matches. */
  category: ContentClass;
  /** Weight contributing to the confidence score; must be positive. */
  weight: number;
  /** Patterns matched against lowercased title + normalized body. */
  patterns: readonly RegExp[];
}

export interface ClassifierOptions {
  /** Override the default ordered rule set. */
  rules?: readonly ClassifierRule[];
}

