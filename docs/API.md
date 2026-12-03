# API Reference

All modules are ESM TypeScript files under `src/` and run directly on Node.js 22 (`.ts` imports include the extension). No build step or third-party package is required.

## `src/core/catalog.ts`

| Export | Description |
| --- | --- |
| `CATALOG_SCHEMA_VERSION` | Current manifest schema version (`2`). |
| `CatalogManifest` | Manifest shape: `schemaVersion`, `generatedAt`, `corpusRoot`, `count`, `uniqueSha256`, `publishers`, `years`, `documents`, optional `conflicts`. |
| `BuildCatalogOptions` | `{ generatedAt?, corpusRoot?, conflictPolicy? }`. |
| `buildCatalog(corpusRoot, options?)` | Scans `*.md` under `corpusRoot`, builds records, resolves conflicts, aggregates summary fields. Throws `DOCUMENT_NOT_FOUND` when the directory is missing. |
| `validateCatalog(input)` | Validates field types, SHA-256 and stable-ID formats, uniqueness, count consistency and deterministic path ordering. Throws `ValidationError`. |
| `loadCatalog(manifestPath)` | Reads JSON, maps `DOCUMENT_NOT_FOUND` to `CATALOG_NOT_FOUND` and parse failures to `INVALID_JSON`, then calls `validateCatalog`. |

## `src/core/document.ts`

| Export | Description |
| --- | --- |
| `DocumentMetadata` | `{ id, filename, publisher, year, title, section, hasInvisibleCharacters }`. |
| `CatalogDocument` | `DocumentMetadata & { path, bytes, sha256 }`. |
| `parseDocumentName(filename)` | Parses a `.md` basename into `DocumentMetadata`; throws `ValidationError` for non-`.md`, path-containing or title-less names. |
| `buildDocumentRecord(filename, corpusRelativeDir, content)` | Produces a `CatalogDocument` with UTF-8 byte length, SHA-256 digest and stable ID. |
| `stripInvisibleCharacters` | Re-export of the encoding helper. |

## Content pipeline

### `src/core/pipeline.ts`

- `runContentPipeline(corpusRoot, options?: ContentPipelineOptions): Promise<ContentPipelineResult>` — orchestrates load → parse → classify → index and validates the result. `ContentPipelineOptions` combines `LoadOptions`, `ParseOptions`, `ClassifierOptions` and `corpusRootLabel`. `ContentPipelineResult` is `{ index, pairs, totalBytes }`.

### `src/core/loader.ts`

- `loadCorpus(corpusRoot, options?: LoadOptions): Promise<LoadResult>` — reads Markdown files in deterministic filename order, verifying path containment.
- `LoadOptions`: `limit` (positive integer), `include` (exact relative filenames), `maxBytes` (non-negative integer).
- `LoadResult`: `{ documents: LoadedDocument[], totalBytes: number }`.

### `src/core/parser.ts`

- `parseDocument(document: LoadedDocument, options?: ParseOptions): ParsedDocument` — pure transformation; strips BOM/CRLF, parses front-matter, extracts normalized links and body date, enforces `maxBodyLength` (default `1_000_000`).
- `extractLinks(content: string): string[]` — extracts and normalizes `http(s)` URLs, including dotted/underlined obfuscations; deduplicated and sorted.
- `ParseOptions`: `maxBodyLength` (positive integer), `requireFrontMatter` (boolean, default `false`).

### `src/core/classifier.ts`

- `classifyText(input: ClassificationInput, options?: ClassifierOptions): Classification` — weighted regex classification over `title + body`; returns `{ category, confidence, rules, links }`.
- `classifyDocument(document: ParsedDocument, options?: ClassifierOptions): Classification` — convenience wrapper around `classifyText`.
- `ClassifierRule`: `{ id, category, weight, patterns: readonly RegExp[] }`. `ClassifierOptions`: `{ rules? }`.
- Default rules: `gambling-brand` (3), `deposit-incentive` (2), `external-link` (1), `editorial-section` (1).

### `src/core/index.ts`

- `CONTENT_INDEX_SCHEMA_VERSION` (`2`).
- `buildContentIndex(pairs: readonly IndexedDocumentPair[], options?: IndexBuildOptions): ContentIndex` — pure aggregation, sorts entries by path and computes class/publisher/year/link-host summaries.
- `validateContentIndex(input: unknown): ContentIndex` — validates shape and required entry fields.
- `IndexedDocumentPair`: `{ document: ParsedDocument, classification: Classification }`.

### `src/core/types.ts`

Exports interfaces `LoadedDocument`, `ParsedDocument`, `Classification`, `IndexEntry`, `ClassSummary`, `ContentIndex` and type `ContentClass = 'promotional' | 'informational' | 'unclassified'`.

## Metadata, classification, identifiers

### `src/core/metadata/schema.ts`

- `FRONT_MATTER_STATUSES`, `FRONT_MATTER_FIELDS`, `FrontMatter`, `FrontMatterBlock`.
- `validateFrontMatter(input): FrontMatter` — enforces the six-field schema in `schemas/content.schema.json`.
- `serializeFrontMatter(metadata): string` — emits a `---` fenced YAML-compatible block.
- `parseFrontMatter(content): FrontMatterBlock | null` — returns `null` when no leading `---` block exists; throws `ValidationError` on unterminated or malformed blocks.

### `src/core/metadata/front-matter.ts`

- `extractFilenameStem(filename): string` — requires a plain `.md` basename.
- `resolveDocumentDate({ filename, content?, fallbackDate? })` — returns `{ date, filenameDate, bodyDate }` with `bodyDate > filenameDate > fallbackDate` precedence.
- `deriveFrontMatter(filename, options?): DerivedFrontMatter` — normalizes a legacy filename/body into validated front-matter; `BuildFrontMatterOptions` accepts `content`, `fallbackDate`, `status`, `slug`.

### `src/core/metadata/slug.ts`

- `buildSlug({ title, category?, source?, year?, date? }): string` — deterministic ASCII slug with an 8-hex digest suffix.

### `src/core/classification/risk-tags.ts` (re-exported by `src/core/classification/index.ts`)

- `REVIEW_TAGS`: `lottery-gambling`, `financial-promotion`, `guaranteed-return`, `mentor-solicitation`, `deposit-incentive`, `suspicious-link`.
- `REVIEW_TAG_RULES`, `ReviewTag`, `ReviewTagRule`, `RiskInput`, `RiskAssessment`.
- `assessRisk(input): RiskAssessment` — returns `{ tags, riskScore, needsReview, evidence }` with `riskScore` bounded to `[0, 100]`.
- `isReviewTag(value)`, `normalizeReviewTags(tags, label?)` — canonical taxonomy validation and ordering.

### `src/core/index-builder/stable-id.ts`

- `STABLE_ID_LENGTH` (`12`), `StableIdInput`.
- `deriveStableId(input): string` — 12-hex SHA-256 prefix of encoding-normalized `path|filename|sha256`.
- `assertStableId(value, label?): string` — validates `^[0-9a-f]{12}(?:-[2-9]\d*)?$`.
- `compareText(a, b): number` — ICU-independent codepoint ordering.
- `allocateStableIds(keys): Map<string, string>` — collision-suffixed IDs for key tuples.

### `src/core/index-builder/conflicts.ts`

- `ConflictPolicy = 'first-wins' | 'last-wins' | 'error'`, `CONFLICT_POLICIES`, `ConflictRecord`, `ResolvableRecord`, `ResolveOptions`, `ResolutionResult`.
- `resolveConflicts(input, options?)` — deterministic duplicate-path and ID-collision resolution; throws `ValidationError` under `policy: 'error'`.

## Utilities

### `src/utils/errors.ts`

- `ERROR_CODES`, `ErrorCode`, `ErrorContext`.
- `CatalogError(message, code?, context?, detail?)` with `toDiagnosticLine(): string`.
- Subclasses: `ValidationError`, `DocumentNotFoundError`, `CatalogNotFoundError`, `PathEscapeError`, `InvalidJsonError`, `InvalidArgumentError`, `EmptyBodyError`, `InvalidUtf8Error`, `MalformedFrontMatterError`, `DuplicateSlugError`, `UnsafePathSegmentError`.
- Boundary helpers: `assertNonEmptyString`, `assertSafePathSegment`, `assertSafeRelativePath`, `assertPlainObject`, `assertPositiveInteger`, `toCatalogError`.

### `src/utils/fs.ts`

- `MarkdownFile`, `resolveContainedPath(root, relativePath)`, `ensureDirectory(dir)`, `listMarkdownFiles(corpusRoot)`, `readUtf8File(absolutePath)`, `readJsonFile(absolutePath)`, `sha256(content)`, `writeJsonFile(absolutePath, data, pretty?)`.

### `src/utils/filename-parser/index.ts`

Re-exports from `encoding.ts` (`detectEncodingArtifacts`, `hasInvisibleCharacters`, `normalizeEncodingArtifacts`, `stripInvisibleCharacters`, `toHalfWidthAscii`, `EncodingArtifactReport`), `date.ts` (`isValidCalendarDate`, `normalizeDate`, `parseBodyUpdateDate`, `parseDate`, `ParsedDate`) and `title.ts` (`normalizeChineseTitle`, `NormalizedTitle`).

### `src/utils/logging/index.ts`

- `LogLevel`, `Logger`, `LoggerOptions`, `createLogger(options?)` (defaults to stderr, level `warn`), `defaultLogger`, `withErrorLogging(stage, operation, logger?)`.

## CLI reference

Both CLIs share `--root DIR`, `--out FILE`, `--compact`, `-h/--help`. Unknown flags or missing option values raise `INVALID_ARGUMENT`.

```bash
node scripts/build-catalog.ts --root docs/content/raw --out docs/content/catalog.json --compact
node scripts/build-content-index.ts --root docs/content/raw --out docs/content/index.json --compact
```

On failure, the CLI writes `[CODE] message` to stderr and exits with code `1`. On success it writes the output path and a summary line to stdout.
