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

