# Changelog

All notable changes to this project are documented here. Dates follow `YYYY-MM-DD` (Asia/Shanghai).

## [Unreleased] - 2026-12-10

### Added

- Added `docs/ARCHITECTURE.md` documenting the layered layout, baseline catalog and four-stage content pipeline, stable ID / slug derivation, error model and schema-version notes.
- Added `docs/CONTENT_GUIDELINES.md` covering legacy filename conventions, UTF-8 and invisible-character cleanup, the six-field front-matter schema, date/ID precedence, classification review workflow and a contribution checklist.
- Added `docs/API.md` with a complete reference for `src/core/`, `src/utils/` and the two CLI entry points.
- Expanded `README.md` with installation and quick start, full usage workflow (catalog build, content pipeline, validation), testing, troubleshooting table and links to architecture/API/content guides.
- Added `tests/fixtures/README.md` explaining the shared deterministic corpus and manifest fixtures.

### Changed

- Synchronized `README.md` with the current codebase layout (`schemas/`, `scripts/build-content-index.ts`, `src/core/` pipeline stages, `src/utils/filename-parser/`, `src/utils/logging/`, `docs/` guides).
- Documented all typed error codes, `CatalogError` diagnostics, structured logging and CLI failure exit behavior.
- Documented the `catalog.json` v1 baseline versus `CATALOG_SCHEMA_VERSION = 2` so regeneration steps are explicit.

## [0.2.0] - 2026-12-10

### Added

- Added `src/utils/filename-parser/` with encoding-artifact detection and cleanup (BOM, zero-width, bidi, full-width ASCII, mojibake), calendar-validated date parsing (Chinese, ISO-like, compact, body `更新时间`) and Chinese headline normalization (`title`, `category`, `source`, `year`).
- Added `schemas/content.schema.json` and `src/core/metadata/` for six-field front-matter parsing, validation, serialization, date precedence (`bodyDate > filenameDate > fallbackDate`) and deterministic ASCII slug generation.
- Added deterministic classification (`promotional` / `informational` / `unclassified` with confidence and matched rules) and sensitive-topic review tagging (`assessRisk` with bounded `[0, 100]` risk score and closed tag taxonomy).
- Added the four-stage content pipeline (`loader.ts`, `parser.ts`, `classifier.ts`, `index.ts`) unified by `runContentPipeline` in `src/core/pipeline.ts`, producing the `schemaVersion: 2` `docs/content/index.json`.
- Added `scripts/build-content-index.ts` CLI sharing `--root`, `--out`, `--compact` and `--help` options with `scripts/build-catalog.ts`.
- Added `src/utils/logging/index.ts` for structured stderr diagnostics (`createLogger`, `withErrorLogging`).
- Added `tests/fixtures/` (deterministic corpus, valid/invalid manifests) and `tests/helpers/temp-dir.ts` so unit tests run independently of `docs/content/raw/` and generated artifacts.

### Changed

- Upgraded the catalog manifest to `schemaVersion: 2` with deterministic conflict resolution (`conflicts`, `first-wins` / `last-wins` / `error`), stable 12-hex IDs and strict sorted-path validation.
- Expanded `src/utils/errors.ts` with the full `ERROR_CODES` vocabulary, structured `context` on `CatalogError`, `toDiagnosticLine()` and additional boundary assertions (`assertSafePathSegment`, `assertSafeRelativePath`, `assertPositiveInteger`, `toCatalogError`).
- Enforced corpus-root containment and UTF-8 / SHA-256 consistency in `src/utils/fs.ts`, `src/core/loader.ts` and `src/core/parser.ts`; added option and payload validation across pipeline stages.

## [0.1.0] - 2026-10-21

### Added

- Migrated all 500 root Markdown files into `docs/content/raw/` to isolate the raw corpus from source code.
- Established modular layout: `src/core/`, `src/utils/`, `scripts/`, `tests/unit/`, and `docs/content/`.
- Added `src/core/document.ts` for filename metadata parsing (year, section, title, publisher, invisible-character detection) and SHA-256 content fingerprinting.
- Added `src/core/catalog.ts` for building, validating, and loading the baseline catalog manifest (`schemaVersion: 1`).
- Added `src/utils/errors.ts` and `src/utils/fs.ts` with typed errors, boundary checks, and path-containment guarantees.
- Added `scripts/build-catalog.ts` CLI with `--root`, `--out`, `--compact`, and `--help` options.
- Generated `docs/content/catalog.json` as the baseline inventory of 500 documents.
- Added unit tests in `tests/unit/` covering document parsing, catalog lifecycle, and validation helpers.
- Added `package.json`, `README.md`, and this changelog with layout and run commands.
