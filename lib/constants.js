/**
 * lib/constants.js - values shared by the engine and the CLIs.
 */

/** Directory names never worth scanning. */
export const DEFAULT_IGNORE_NAMES = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit',
  'coverage', 'vendor', 'Pods', '.build', 'DerivedData', '.gradle', '.idea',
  'target', 'bin', 'obj', '.venv', 'venv', '__pycache__', '.cache',
]);

/** The report sections the skill's format allows, in the order they appear. */
export const REPORT_SECTIONS = ['summary', 'critical', 'improvements', 'craft', 'works', 'platform'];

/** Locale keys the DSH plugin and the CLI both name. */
export const TOOL_NAMES = {
  contrast: 'loupe_contrast',
  scan: 'loupe_scan',
  spec: 'loupe_spec',
  doc: 'loupe_doc',
  about: 'loupe_about',
};
