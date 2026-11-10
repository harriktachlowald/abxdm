/**
 * Sensitive-topic review tagging for lottery and financial promotion content.
 *
 * Pure, deterministic evaluation: the same normalized title/body/links always
 * produce the same ordered tag list, risk score and review decision.
 */

import { normalizeEncodingArtifacts } from '../../utils/filename-parser/encoding.ts';
import { ValidationError, assertPlainObject } from '../../utils/errors.ts';

/** Ordered, closed taxonomy of review tags. */
export const REVIEW_TAGS = [
  'lottery-gambling',
  'financial-promotion',
  'guaranteed-return',
  'mentor-solicitation',
  'deposit-incentive',
  'suspicious-link',
] as const;

export type ReviewTag = (typeof REVIEW_TAGS)[number];

export interface ReviewTagRule {
  /** Tag assigned when any pattern matches. */
  tag: ReviewTag;
  /** Contribution to the bounded risk score. */
  weight: number;
  /** Patterns evaluated against normalized (lowercased) text. */
  patterns: readonly RegExp[];
}

/** Weighted rules covering lottery, financial promotion and solicitation terms. */
