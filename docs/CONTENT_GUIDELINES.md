# Content Contribution Guidelines

This guide describes how to add, clean and review documents in `docs/content/raw/` and how to keep the generated catalog and content index consistent.

> **Scope note:** The existing corpus consists of legacy Chinese-language web articles (many about lottery/gambling promotion). It is archived for analysis and classification, not endorsed. New contributions must follow the conventions below and should avoid adding promotional or misleading financial material.

## File naming convention

Legacy filenames carry structured metadata. The canonical pattern is:

```text
<year><separator><section><headline>--<publisher>.md
```

Examples:

- `2024知识一览：大发倍投5期计划--资金财经.md`
- `2026变化解读｜彩票1分快3app--全球观察.md`
- `说明文档.md` (plain document: `year = null`, `publisher = null`)

Parsing rules implemented in `src/utils/filename-parser/title.ts` and `src/core/document.ts`:

1. The filename must be a plain `.md` basename (no path separators, no NUL).
2. Invisible characters (BOM `U+FEFF`, zero-width `U+200B–U+200F`, `U+2060–U+206F`, bidi overrides `U+202A–U+202E`) are stripped before splitting and flagged as `hasInvisibleCharacters: true`.
3. Full-width ASCII letters/digits are converted to half-width; full-width punctuation such as `：` and `｜` is preserved for baseline title compatibility.
4. The publisher (`source`) is the text after the **last** `--` separator. An empty suffix yields `publisher: null`.
5. A leading four-digit year (`19xx`/`20xx`) is removed from the headline and stored as `year`.
6. `section` (`category`) is the leading label before the first `：`, `:`, `｜` or `|` in the cleaned title. If none exists, it equals the title.
7. `title` is the cleaned headline without the year prefix and publisher suffix.

**Do not** rename existing corpus files: `id` derives from the exact filename and content digest, and renaming breaks traceability against the baseline catalog.

## Encoding and body conventions

- Files must be valid UTF-8, without a leading BOM. Normalize CRLF to LF.
- Remove zero-width and bidi control characters from both filenames and bodies; record `hasInvisibleCharacters` when present in the original filename.
- Keep the body free of `---` fenced front-matter unless it conforms to the six-field schema below.
- If a document carries an `更新时间` timestamp, use `更新时间：YYYY年MM月DD日HH时MM分SS秒` so `parseBodyUpdateDate` can extract it.
- Body length is capped at `1_000_000` characters by default (`ParseOptions.maxBodyLength`).

## Front-matter schema

Optional leading front-matter is validated against `schemas/content.schema.json` and `src/core/metadata/schema.ts`:

```markdown
---
title: 变化解读｜彩票1分快3app
category: 变化解读
source: 全球观察
slug: 2026-变化解读-8a1b2c3d
date: 2026-09-06
status: raw
---

正文内容
```

| Field | Rule |
| --- | --- |
| `title` | Non-empty single-line string, 1–200 characters |
| `category` | Non-empty single-line string, 1–80 characters |
| `source` | Non-empty single-line string, 1–80 characters |
| `slug` | Lowercase ASCII words separated by single hyphens, 4–96 characters, matching `^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| `date` | Real calendar date `YYYY-MM-DD` (years 1900–2100; no rollover) |
| `status` | One of `raw`, `draft`, `reviewed`, `published`, `archived` |

Only these six fields are allowed; unknown fields, duplicate keys, multiline values, unterminated `---` blocks and malformed `key: value` lines raise `ValidationError`. Use `deriveFrontMatter(filename, { content })` to generate valid metadata from a legacy filename and body, and `serializeFrontMatter(metadata)` to write the block.

## Dates and identifiers

- **Date precedence** (`resolveDocumentDate`): body `更新时间` > date in filename > `fallbackDate`. Dates are normalized to `YYYY-MM-DD` and validated as real calendar dates (`isValidCalendarDate`).
- **Stable IDs** (`deriveStableId`): first 12 hex characters of the SHA-256 digest of the encoding-normalized `path|filename|sha256`. Content digest disambiguates identical filenames; `resolveConflicts` suffixes collisions with `-2`, `-3`, …
- **Slugs** (`buildSlug`): year prefix (when available) + ASCII words from category/title/source (max 40 characters) + 8 hex characters of a SHA-256 digest of the normalized metadata fields.

## Classification and review workflow

1. `classifyDocument` assigns `promotional`, `informational` or `unclassified` with a confidence in `[0, 1]` and the ordered list of matched rule IDs. Promotional signals include lottery/gambling brands, deposit incentives and external links; editorial section words (科普、解读、指南、课堂、观察、报告、速览、榜单、专栏) contribute informational weight.
2. `assessRisk` in `src/core/classification/risk-tags.ts` produces a deterministic review assessment using the closed tag taxonomy `lottery-gambling`, `financial-promotion`, `guaranteed-return`, `mentor-solicitation`, `deposit-incentive`, `suspicious-link` and a bounded `riskScore` in `[0, 100]`. `needsReview` is `true` when any tag matches.
3. `extractLinks` normalizes obfuscated external URLs; unique sorted links are attached to each index entry and aggregated into `linkHosts`.

## Step-by-step contribution checklist

1. Add or update the `.md` file in `docs/content/raw/` following the naming and encoding rules above.
2. Check front-matter (if present) with `validateFrontMatter` or derive it via `deriveFrontMatter`.
3. Regenerate both artifacts:

   ```bash
   npm run catalog:build
   npm run catalog:verify
   node scripts/build-content-index.ts --out docs/content/index.json
   ```

4. Review the diff in `docs/content/catalog.json` and `docs/content/index.json`. Expect `count`, `uniqueSha256`, `publishers`, `years`, `classes` and `linkHosts` to change only for intentional reasons.
5. Run `npm test` and add a unit test in `tests/unit/` (plus a fixture in `tests/fixtures/` if needed) for any new parser, classifier or validation behavior.
6. Record user-visible behavior changes in `CHANGELOG.md`.

## Do / Don't

- **Do** keep filenames stable, use UTF-8 without BOM, prefer explicit `更新时间` timestamps, and validate generated JSON before committing.
- **Do** use `tests/fixtures/` for test corpora so unit tests stay fast and independent of `docs/content/raw/`.
- **Don't** add path separators, control characters or invisible characters to filenames; `extractFilenameStem` and `assertSafePathSegment` reject them.
- **Don't** hand-edit `catalog.json` or `index.json`; regenerate them from the CLI so deterministic ordering, IDs and digest checks stay consistent.
- **Don't** introduce `..` or absolute paths in `include` filters or manifest paths — `resolveContainedPath` enforces corpus-root containment with `PATH_ESCAPE`.
