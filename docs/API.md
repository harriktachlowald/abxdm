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

