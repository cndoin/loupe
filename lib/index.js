/**
 * lib/index.js - the public surface of the Loupe engine.
 *
 * Two consumers exist by design: the standalone CLI in scripts/ and the DSH plugin in
 * dsh/. Both import this, so a number computed in a chat and a number computed in a
 * terminal is the same number from the same code.
 */

export * as data from './data.js';
export * as contrast from './contrast.js';
export * as slop from './slop.js';
export * as report from './report.js';
export * as repo from './repo.js';

export const VERSION = '1.0.0';
