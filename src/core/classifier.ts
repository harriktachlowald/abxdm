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
