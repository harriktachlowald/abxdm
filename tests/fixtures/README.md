# Test fixtures

Shared deterministic inputs used by `tests/unit/`:

- `corpus/` — small Markdown corpus with representative legacy filenames, invisible characters, front-matter, links and duplicate bodies.
- `manifest-valid.json` — a valid `schemaVersion: 2` catalog manifest matching `corpus/`.
- `manifest-invalid.json` — a structurally invalid catalog manifest used for validation error cases.

Fixtures are checked into the repository so tests never depend on `docs/content/raw/` or on generated artifacts. `tests/helpers/temp-dir.ts` copies fixtures into an isolated temporary directory whenever a test needs to mutate files or exercise CLI paths.
