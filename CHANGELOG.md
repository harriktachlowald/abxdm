# Changelog

All notable changes to this project are documented here. Dates follow `YYYY-MM-DD` (Asia/Shanghai).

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
