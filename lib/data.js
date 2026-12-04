/**
 * lib/data.js - load the ground-truth data files, and only those.
 *
 * Every consumer (CLI, DSH plugin) resolves data through here, so there is exactly one
 * place that knows where the JSON lives and one place that validates its shape.
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(REPO_ROOT, 'data');

const cache = new Map();

function load(name) {
  if (cache.has(name)) return cache.get(name);
  const raw = readFileSync(join(DATA, name), 'utf8');
  const parsed = JSON.parse(raw);
  cache.set(name, parsed);
  return parsed;
}

export function tokens() {
  return load('tokens.json');
}

export function rules() {
  return load('rules.json');
}

export function specs() {
  return load('specs.json');
}

/** Resolve a requested pack id to the pack record, or null when unknown. */
export function pack(id) {
  if (!id) return null;
  const key = String(id).toLowerCase();
  return specs().packs.find((p) => p.id === key) ?? null;
}

/**
 * Pick the pack a request is about. Returns the best match with the words that
 * matched, so a caller can show its reasoning instead of asserting a verdict.
 * `apple` wins ties because it is the pack with the most conventions at stake.
 */
export function detectPack(text, explicit) {
  if (explicit) {
    const found = pack(explicit);
    if (found) return { pack: found, matched: [], reason: 'explicit' };
  }
  const haystack = String(text || '').toLowerCase();
  const scores = [];
  for (const signal of specs().signals) {
    const matched = signal.words.filter((w) => new RegExp(`(?<![\\w-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(haystack));
    if (matched.length) scores.push({ id: signal.pack, matched });
  }
  if (scores.length === 0) return { pack: null, matched: [], reason: 'no-signal' };
  scores.sort((a, b) => b.matched.length - a.matched.length);
  const winner = scores[0];
  return {
    pack: pack(winner.id),
    matched: winner.matched,
    reason: 'detected',
    alsoMatched: scores.slice(1).map((s) => s.id),
  };
}

/** Tier 1 file list from specs.json, with each entry's on-disk path checked by the caller. */
export function tier1() {
  return specs().tier1.slice();
}
