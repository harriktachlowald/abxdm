/**
 * Single documented entry point for the content pipeline.
 *
 *   loadCorpus (loader.ts)        -> LoadedDocument[]
 *   parseDocument (parser.ts)     -> ParsedDocument
 *   classifyDocument (classifier.ts) -> Classification
 *   buildContentIndex (index.ts)  -> ContentIndex
 *
 * Each stage has explicit inputs and outputs and can be used independently;
 * `runContentPipeline` wires them together with shared boundary checks.
 */
