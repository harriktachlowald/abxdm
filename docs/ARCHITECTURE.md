# Architecture

`abxdm` is a zero-dependency TypeScript project (Node.js 22 native `.ts` execution) that turns a flat directory of legacy Chinese Markdown files into two deterministic JSON artifacts:

- `docs/content/catalog.json` — baseline file inventory (`schemaVersion: 2` in code; see the note below about the checked-in v1 baseline).
- `docs/content/index.json` — structured content index with normalization, classification and aggregated statistics (`schemaVersion: 2`).

The raw corpus lives in `docs/content/raw/` and is treated as immutable input. Source code, tests and generated artifacts are strictly separated from it.

