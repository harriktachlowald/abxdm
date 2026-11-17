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
export const REVIEW_TAG_RULES: readonly ReviewTagRule[] = [
  {
    tag: 'lottery-gambling',
    weight: 30,
    patterns: [
      /彩票/, /大发/, /快\s*3/, /快3/, /分分彩/, /三分彩/, /彩神/, /倍投/,
      /大小单双/, /单双/, /购彩/, /博彩/, /下注/, /赔率/, /庄家/, /开奖/,
      /走势/, /计划软件/, /口诀/,
    ],
  },
  {
    tag: 'financial-promotion',
    weight: 25,
    patterns: [
      /赚钱/, /收益/, /投资/, /理财/, /暴利/, /资金盘/, /高息/, /稳赚/,
      /返利/, /返佣/, /分红/, /套利/, /发财/, /财富/, /炒/,
    ],
  },
  {
    tag: 'guaranteed-return',
    weight: 25,
    patterns: [
      /包赚/, /稳赚/, /必中/, /必赢/, /回本/, /上岸/, /回血/, /保本/,
      /稳赢/, /稳赚不赔/, /内部精准/, /稳单/, /包赢/, /一定赚/,
    ],
  },
  {
    tag: 'mentor-solicitation',
    weight: 20,
    patterns: [
      /导师/, /带单/, /带赚/, /带人/, /带导师/, /老师/, /计划团队/,
      /聊天室/, /群主/, /加群/, /qq/, /微信/, /报名/,
    ],
  },
  {
    tag: 'deposit-incentive',
    weight: 20,
    patterns: [
      /首存/, /充值/, /存款/, /开户/, /邀请码/, /注册送/, /邀请大全/,
      /代理/, /送彩金/, /优惠活动/, /提现/, /下载入口/, /app软件/,
    ],
  },
  {
    tag: 'suspicious-link',
    weight: 15,
    patterns: [/https?:\/\//, /\.vip\b/, /\.cc\b/, /postimg/],
  },
];

const TAG_SET = new Set<string>(REVIEW_TAGS);
const MAX_RISK_SCORE = 100;

export interface RiskInput {
  title: string;
  body?: string;
  links?: readonly string[];
}

export interface RiskAssessment {
  /** Deterministically ordered review tags (taxonomy order). */
  tags: ReviewTag[];
  /** Bounded integer score in [0, 100]. */
  riskScore: number;
  /** True when at least one sensitive-topic tag matched. */
  needsReview: boolean;
  /** Distinct normalized rules/terms that contributed evidence, sorted. */
  evidence: string[];
}

export function isReviewTag(value: unknown): value is ReviewTag {
  return typeof value === 'string' && TAG_SET.has(value);
}

/** Normalize and deduplicate review tags in canonical taxonomy order. */
export function normalizeReviewTags(tags: readonly unknown[], label = 'reviewTags'): ReviewTag[] {
  if (!Array.isArray(tags)) {
    throw new ValidationError(`${label} must be an array`, { label });
  }
  const unique = new Set<ReviewTag>();
  for (const tag of tags) {
    if (!isReviewTag(tag)) {
      throw new ValidationError(`Unknown review tag: ${String(tag)}`, { label });
    }
    unique.add(tag);
  }
  return REVIEW_TAGS.filter((tag) => unique.has(tag));
}

function textForMatching(input: RiskInput): string {
  const body = input.body ?? '';
  const linkText = (input.links ?? []).join(' ');
  return normalizeEncodingArtifacts(`${input.title}\n${body}\n${linkText}`).toLowerCase();
}

/** Evaluate sensitive lottery / financial promotion rules against input text. */
export function assessRisk(input: RiskInput): RiskAssessment {
  assertPlainObject(input, 'Risk assessment input');
  if (typeof input.title !== 'string' || input.title.trim().length === 0) {
    throw new ValidationError('Risk assessment input.title must be a non-empty string', { field: 'title' });
  }
  if (input.body !== undefined && typeof input.body !== 'string') {
    throw new ValidationError('Risk assessment input.body must be a string', { field: 'body' });
  }
  if (input.links !== undefined && (!Array.isArray(input.links) || input.links.some((link) => typeof link !== 'string'))) {
    throw new ValidationError('Risk assessment input.links must be an array of strings', { field: 'links' });
  }

  const text = textForMatching(input);
  const matched = new Set<ReviewTag>();
  const evidence = new Set<string>();
  let rawScore = 0;

  for (const rule of REVIEW_TAG_RULES) {
    for (const [index, pattern] of rule.patterns.entries()) {
      if (pattern.test(text)) {
        matched.add(rule.tag);
        evidence.add(`${rule.tag}:${index}`);
        rawScore += Math.round(rule.weight / rule.patterns.length);
      }
    }
  }

  const tags = REVIEW_TAGS.filter((tag) => matched.has(tag));
  const riskScore = tags.length === 0 ? 0 : Math.min(MAX_RISK_SCORE, Math.max(1, rawScore));
  return {
    tags,
    riskScore,
    needsReview: tags.length > 0,
    evidence: [...evidence].sort(),
  };
}
