/**
 * Sensitive-topic classification helpers for the content pipeline.
 */

export {
  REVIEW_TAGS,
  REVIEW_TAG_RULES,
  assessRisk,
  isReviewTag,
  normalizeReviewTags,
  type ReviewTag,
  type ReviewTagRule,
  type RiskAssessment,
  type RiskInput,
} from './risk-tags.ts';
