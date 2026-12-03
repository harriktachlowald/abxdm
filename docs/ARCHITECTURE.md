# Architecture

`abxdm` is a zero-dependency TypeScript project (Node.js 22 native `.ts` execution) that turns a flat directory of legacy Chinese Markdown files into two deterministic JSON artifacts:

- `docs/content/catalog.json` — baseline file inventory (`schemaVersion: 2` in code; see the note below about the checked-in v1 baseline).
- `docs/content/index.json` — structured content index with normalization, classification and aggregated statistics (`schemaVersion: 2`).

The raw corpus lives in `docs/content/raw/` and is treated as immutable input. Source code, tests and generated artifacts are strictly separated from it.

## Layered layout

```text
scripts/                          CLI entry points (thin argument parsing + exit codes)
├── build-catalog.ts              --root / --out / --compact / --help
└── build-content-index.ts        --root / --out / --compact / --help

src/utils/                        Pure primitives, no corpus/domain knowledge
├── errors.ts                     CatalogError hierarchy, ERROR_CODES, boundary assertions
├── fs.ts                         Path containment, UTF-8 reads, SHA-256, JSON writes
├── filename-parser/
│   ├── encoding.ts               BOM / zero-width / bidi / full-width / mojibake cleanup
│   ├── date.ts                   Chinese, ISO-like and compact date parsing + calendar validation
│   ├── title.ts                  Legacy filename -> title, section, publisher, year
│   └── index.ts                  Barrel exports
└── logging/index.ts              Structured stderr diagnostics (createLogger, withErrorLogging)

src/core/                         Domain logic
├── document.ts                   parseDocumentName, buildDocumentRecord (catalog document shape)
├── catalog.ts                    buildCatalog, validateCatalog, loadCatalog
├── types.ts                      LoadedDocument, ParsedDocument, Classification, IndexEntry, ContentIndex
├── loader.ts                     Stage 1: disk -> LoadedDocument[]
├── parser.ts                     Stage 2: LoadedDocument -> ParsedDocument
├── classifier.ts                 Stage 3: ParsedDocument -> Classification
├── index.ts                      Stage 4: pairs -> ContentIndex + validateContentIndex
├── pipeline.ts                   runContentPipeline orchestration
├── metadata/
│   ├── schema.ts                 Six-field front-matter parse/validate/serialize
│   ├── front-matter.ts           deriveFrontMatter, resolveDocumentDate, extractFilenameStem
│   └── slug.ts                   Deterministic ASCII slug with 8-hex digest suffix
├── classification/
│   ├── risk-tags.ts              Sensitive-topic review tags and bounded risk score
│   └── index.ts                  Barrel exports
└── index-builder/
    ├── stable-id.ts              deriveStableId, assertStableId, compareText, allocateStableIds
    └── conflicts.ts              resolveConflicts (first-wins / last-wins / error)
```

## Two pipelines

### 1. Baseline catalog (`src/core/catalog.ts`)

`buildCatalog(corpusRoot, options)` lists `*.md` files via `src/utils/fs.ts`, reads each as UTF-8, builds a `CatalogDocument` with `buildDocumentRecord`, runs `resolveConflicts` to guarantee unique paths and stable IDs, then aggregates `publishers`, `years`, `count` and `uniqueSha256`.

`validateCatalog` enforces the manifest contract (field types, 12-hex stable IDs, 64-hex SHA-256 digests, no duplicate paths or IDs, deterministic codepoint path sorting, `count === documents.length`). `loadCatalog` reads JSON from disk, converts a missing file to `CATALOG_NOT_FOUND` and malformed JSON to `INVALID_JSON`, then delegates to `validateCatalog`.

`scripts/build-catalog.ts` calls `buildCatalog`, validates, writes the JSON file, reloads and re-validates it before reporting success.

### 2. Content pipeline (`src/core/pipeline.ts`)

`runContentPipeline(corpusRoot, options)` wires four independently usable stages:

| Stage | Module | Input | Output |
| --- | --- | --- | --- |
| 1. Load | `loader.ts` | corpus root + `LoadOptions` (`limit`, `include`, `maxBytes`) | `LoadResult { documents, totalBytes }` |
| 2. Parse | `parser.ts` | `LoadedDocument` + `ParseOptions` (`maxBodyLength`, `requireFrontMatter`) | `ParsedDocument` |
| 3. Classify | `classifier.ts` | `ParsedDocument` + `ClassifierOptions` (`rules`) | `Classification` |
| 4. Index | `index.ts` | `IndexedDocumentPair[]` + `IndexBuildOptions` | `ContentIndex` |

The result is `{ index, pairs, totalBytes }`. `scripts/build-content-index.ts` writes `index` to `docs/content/index.json` after `validateContentIndex`.

**Parsing details:** `parseDocument` extracts optional `---` fenced front-matter (flat `key: value` subset, six required fields), strips a leading BOM, normalizes CRLF to LF, enforces `maxBodyLength` (default `1_000_000` characters), extracts external `http(s)` URLs (including dotted/underlined obfuscations) and reads the body `更新时间` timestamp.

**Classification details:** `classifyText` evaluates ordered weighted `RegExp` rules (`gambling-brand` w=3, `deposit-incentive` w=2, `external-link` w=1, `editorial-section` w=1) over lowercased `title + normalizedBody`. Links add the `external-link` rule when no pattern matched. The winning bucket is `promotional` when promotional >= informational, otherwise `informational`; when no rule matches the bucket is `unclassified` with confidence `0`. Confidence is `winningScore / totalScore` rounded to four decimals and clamped to `[0, 1]`. Rules can be overridden via `ClassifierOptions.rules`.

**Index aggregation:** `buildContentIndex` prefers front-matter fields over filename-derived metadata (`title`, `section`/`category`, `publisher`/`source`, `date`, `slug`), falls back to `bodyDate` and `buildSlug`, sorts entries by `path` (`zh-CN` locale), and computes `classes`, `publishers`, `years`, `linkHosts` and `uniqueSha256`.

## Identifiers and normalization

- **Stable ID:** `deriveStableId` hashes `normalizeEncodingArtifacts(path) | normalizeEncodingArtifacts(filename) | sha256` and takes the first 12 hex characters. Encoding cleanup keeps IDs stable when a legacy filename is sanitized; the optional content digest disambiguates otherwise identical names. `resolveConflicts` appends `-2`, `-3`, … for hash collisions.
- **Slug:** `buildSlug` concatenates an optional year prefix, up to 40 characters of ASCII words from `category + title + source`, and an 8-hex SHA-256 digest of the normalized metadata fields.
- **Encoding:** `normalizeEncodingArtifacts` removes BOM/zero-width/bidi characters, repairs common UTF-8-as-Windows-1252 mojibake, converts full-width ASCII to half-width, and collapses whitespace while preserving CJK text. `hasInvisibleCharacters` flags BOM/zero-width/bidi presence for downstream cleaning.
- **Dates:** `isValidCalendarDate` bounds years to `1900..2100` and rejects rollovers such as `2026-02-30`. Date precedence in `resolveDocumentDate` is `bodyDate > filenameDate > fallbackDate`.

## Error model

All expected failures are `CatalogError` subclasses with a stable `code`, `context` map and optional `detail`. `ERROR_CODES` in `src/utils/errors.ts` lists the full vocabulary: `CATALOG_ERROR`, `VALIDATION_ERROR`, `DOCUMENT_NOT_FOUND`, `CATALOG_NOT_FOUND`, `PATH_ESCAPE`, `INVALID_JSON`, `INVALID_ARGUMENT`, `EMPTY_BODY`, `INVALID_UTF8`, `MALFORMED_FRONT_MATTER`, `DUPLICATE_SLUG`, `UNSAFE_PATH_SEGMENT`, `INVALID_FILE_TYPE`.

`CatalogError.toDiagnosticLine()` renders `[CODE] message (key=value ...)`; `createLogger` writes that format to stderr (stdout stays reserved for CLI results). `withErrorLogging(stage, operation)` adds `stage=...` context and rethrows so CLI exit codes remain intact. Both CLIs print `[CODE] message` on failure and set `process.exitCode = 1`.

Path containment is enforced by `resolveContainedPath(root, relativePath)` (rejects paths outside the resolved root with `PATH_ESCAPE`) and by `assertSafePathSegment` / `assertSafeRelativePath` (reject `.`, `..`, separators, NUL and control characters with `UNSAFE_PATH_SEGMENT`). `extractFilenameStem` additionally requires a plain `.md` basename.

## Determinism and testing

- File ordering uses `localeCompare(..., 'zh-CN')` for listing and `compareText` (codepoint order, ICU-independent) for catalog validation and conflict resolution.
- `generatedAt` defaults to `null` in `buildCatalog` so library calls are byte-for-byte deterministic; the CLI passes `new Date().toISOString()`.
- `tests/fixtures/` contains a small deterministic corpus and valid/invalid manifests, so unit tests never depend on `docs/content/raw/` or generated artifacts. `tests/helpers/temp-dir.ts` copies fixtures to an isolated temporary directory for mutating tests.
- Run `npm test` (or `npm run test:coverage`) to execute `tests/unit/*.test.ts` with `node --test`.

## Schema version note

`src/core/catalog.ts` currently exports `CATALOG_SCHEMA_VERSION = 2` and `src/core/index.ts` uses `CONTENT_INDEX_SCHEMA_VERSION = 2`. The checked-in `docs/content/catalog.json` is the original `schemaVersion: 1` baseline generated by the early catalog tool; `npm run catalog:build` regenerates it in the current v2 format. Regenerating artifacts intentionally changes `generatedAt`; pass `generatedAt: null` through `buildCatalog` when byte-stable output is required.
