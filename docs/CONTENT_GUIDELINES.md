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

