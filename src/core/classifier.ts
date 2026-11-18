/**
 * Content pipeline stage 3: deterministic classification of parsed documents.
 *
 * Input: ParsedDocument (or normalized text plus links).
 * Output: Classification with bucket, confidence in [0, 1], matched rules and links.
 * Pure function: no filesystem access and no hidden global state.
 */

import { assertNonEmptyString, assertPlainObject } from '../utils/errors.ts';
import { assessRisk, type ReviewTag } from './classification/index.ts';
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

const PROMOTIONAL_RULES: readonly ClassifierRule[] = [
  {
    id: 'gambling-brand',
    category: 'promotional',
    weight: 3,
    patterns: [/大发/, /快\s*3/, /快3/, /彩票/, /倍投/, /单双/, /大小单双/, /导师/, /回血/, /上岸/, /包赚/, /必中/],
  },
  {
    id: 'deposit-incentive',
    category: 'promotional',
    weight: 2,
    patterns: [/首存/, /存款/, /返利/, /注册.*送/, /邀请码/, /开户/, /代理返佣/],
  },
  {
    id: 'external-link',
    category: 'promotional',
    weight: 1,
    patterns: [/https?:\/\//],
  },
];

const INFORMATIONAL_RULES: readonly ClassifierRule[] = [
  {
    id: 'editorial-section',
    category: 'informational',
    weight: 1,
    patterns: [/科普/, /解读/, /指南/, /课堂/, /观察/, /报告/, /速览/, /榜单/, /专栏/],
  },
];

const DEFAULT_RULES: readonly ClassifierRule[] = [...PROMOTIONAL_RULES, ...INFORMATIONAL_RULES];

function validateRules(rules: readonly ClassifierRule[]): void {
  if (!Array.isArray(rules)) {
    throw new TypeError('Classifier rules must be an array');
  }
  for (const [index, rule] of rules.entries()) {
    assertPlainObject(rule, `Classifier rule at index ${index}`);
    assertNonEmptyString(rule.id, `Classifier rule ${index}.id`);
    if (rule.category !== 'promotional' && rule.category !== 'informational' && rule.category !== 'unclassified') {
      throw new TypeError(`Invalid classifier rule category: ${String(rule.category)}`);
    }
    if (typeof rule.weight !== 'number' || !Number.isFinite(rule.weight) || rule.weight <= 0) {
      throw new TypeError(`Classifier rule ${rule.id} weight must be a positive finite number`);
    }
    if (!Array.isArray(rule.patterns) || rule.patterns.some((pattern) => !(pattern instanceof RegExp))) {
      throw new TypeError(`Classifier rule ${rule.id} patterns must be RegExp instances`);
    }
  }
}

export interface ClassificationInput {
  title: string;
  body: string;
  links?: readonly string[];
}

/** Classify normalized text using the ordered, weighted rule set. */
export function classifyText(input: ClassificationInput, options: ClassifierOptions = {}): Classification {
  assertPlainObject(input, 'Classification input');
  assertNonEmptyString(input.title, 'Classification input.title');
  if (typeof input.body !== 'string') {
    throw new TypeError('Classification input.body must be a string');
  }
  const rules = options.rules ?? DEFAULT_RULES;
  validateRules(rules);

  const links = input.links === undefined ? [] : [...input.links];
  const lowerText = `${input.title}\n${input.body}`.toLowerCase();
  const scores: Record<ContentClass, number> = {
    promotional: 0,
    informational: 0,
    unclassified: 0,
  };
  const matched: string[] = [];

  for (const rule of rules) {
    if (rule.patterns.some((pattern) => pattern.test(lowerText))) {
      matched.push(rule.id);
      scores[rule.category] += rule.weight;
    }
  }
  if (links.length > 0 && !matched.includes('external-link')) {
    matched.push('external-link');
    scores.promotional += 1;
  }

  const total = scores.promotional + scores.informational;
  let category: ContentClass = 'unclassified';
  if (total > 0) {
    category = scores.promotional >= scores.informational ? 'promotional' : 'informational';
  }
  const confidence = total === 0
    ? 0
    : Math.min(1, Number((scores[category] / total).toFixed(4)));

  return { category, confidence, rules: matched, links };
}

/** Classify a ParsedDocument produced by the parser stage. */
export function classifyDocument(document: ParsedDocument, options: ClassifierOptions = {}): Classification {
  assertPlainObject(document, 'Parsed document');
  return classifyText({
    title: document.filenameMetadata.title,
    body: document.normalizedBody,
    links: document.links,
  }, options);
}
