/**
 * Public API for the normalized Markdown front-matter schema and derivation.
 */

export {
  FRONT_MATTER_FIELDS,
  FRONT_MATTER_STATUSES,
  parseFrontMatter,
  serializeFrontMatter,
  validateFrontMatter,
  type FrontMatter,
  type FrontMatterBlock,
  type FrontMatterStatus,
} from './schema.ts';
export {
  deriveFrontMatter,
  extractFilenameStem,
  resolveDocumentDate,
  type BuildFrontMatterOptions,
  type DerivedFrontMatter,
} from './front-matter.ts';
export { buildSlug } from './slug.ts';
