/**
 * lib/repo.js - read the guidance corpus, and only what a review asked for.
 *
 * Both consumers need this: the CLI prints a file for a terminal, the DSH plugin
 * returns it as a tool result. Keeping the resolution and the budget check here means
 * a review cannot quietly load the whole corpus in one place and not the other.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, specs, tier1 } from './data.js';

const REF = join(REPO_ROOT, 'references');

/** Normalize the many ways a caller might name a page. */
export function resolveReference(name) {
  if (!name) return null;
  const clean = String(name).trim()
    .replace(/^\.?\//, '')
    .replace(/\\/g, '/')
    .replace(/\.md$/i, '');

  // A caller may name a page by bare slug ("buttons"), by directory-qualified path
  // ("hig/buttons", "specs/fluent"), or with an extension. Try the qualified form first so
  // an explicit "specs/fluent" cannot be shadowed by a HIG page of the same name.
  const tries = [];
  const push = (dir, stem) => {
    tries.push(join(dir, `${stem}.md`));
    tries.push(join(dir, stem));
  };

  for (const prefix of ['hig/', 'specs/']) {
    if (clean.startsWith(prefix)) {
      push(join(REF, prefix.replace(/\/$/, '')), clean.slice(prefix.length));
    }
  }
  // Companions live directly in references/, so try the bare name there before HIG.
  push(REF, clean);
  push(join(REF, 'hig'), clean);
  push(join(REF, 'specs'), clean);
  push(REPO_ROOT, clean);

  for (const candidate of tries) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Every page the corpus offers, by slug, for discovery. */
export function listReferences() {
  const out = { hig: [], specs: [], companions: [] };
  const higDir = join(REF, 'hig');
  if (existsSync(higDir)) {
    for (const f of readdirSync(higDir)) {
      if (f.endsWith('.md')) out.hig.push(f.replace(/\.md$/, ''));
    }
  }
  const specDir = join(REF, 'specs');
  if (existsSync(specDir)) {
    for (const f of readdirSync(specDir)) {
      if (f.endsWith('.md')) out.specs.push(`specs/${f.replace(/\.md$/, '')}`);
    }
  }
  for (const f of readdirSync(REF)) {
    if (f.endsWith('.md')) out.companions.push(f.replace(/\.md$/, ''));
  }
  return out;
}

/**
 * Build the load set for one review: Tier 1, the pack's Tier 2 rows, then whatever the
 * caller says is on screen. Returns the plan and whether it exceeds the budget, so a
 * caller can trim before reading rather than after.
 */
export function planLoad({ packId = null, screen = [], extra = [] } = {}) {
  const doc = specs();
  const set = new Set(tier1());
  if (packId) {
    const p = doc.packs.find((x) => x.id === packId);
    if (p) for (const f of p.tier2) set.add(`references/${f}`);
  }
  for (const item of [...screen, ...extra]) {
    const resolved = resolveReference(item);
    if (!resolved) continue;
    set.add(resolved.slice(REPO_ROOT.length + 1).split('\\').join('/'));
  }
  const files = [...set];
  return {
    files,
    count: files.length,
    overBudget: files.length > doc.budget.hardCeiling,
    budget: doc.budget,
    note: files.length > doc.budget.hardCeiling
      ? `Past ${doc.budget.hardCeiling} files you are reading the corpus instead of the design. Cut to the rows that changed a finding.`
      : null,
  };
}

/** Read one reference, optionally a byte-bounded slice. */
export function readReference(name, { maxChars = 120000 } = {}) {
  const path = resolveReference(name);
  if (!path) {
    return {
      ok: false,
      error: `no such reference: ${name}`,
      hint: 'Call loupe_about for the page list, or use references/routing-index.md to find the right slug.',
    };
  }
  const text = readFileSync(path, 'utf8');
  const truncated = text.length > maxChars;
  return {
    ok: true,
    path: path.slice(REPO_ROOT.length + 1).split('\\').join('/'),
    chars: text.length,
    truncated,
    text: truncated ? text.slice(0, maxChars) : text,
    ...(truncated ? { note: `truncated at ${maxChars} chars; request a smaller page or read the file directly` } : {}),
  };
}

/** The eight Apple principles, as data, so a caller never paraphrases them wrongly. */
export function principles() {
  return [
    { name: 'Purpose', line: 'Make something meaningful', ask: 'What is this screen for, and does the design serve it?' },
    { name: 'Agency', line: 'Let people do things their own way', ask: 'Can people explore, skip, and recover from mistakes?' },
    { name: 'Responsibility', line: "Act in people's best interest", ask: 'Are permissions, data use, and intent transparent?' },
    { name: 'Familiarity', line: 'Build on what people know', ask: 'Do patterns match the platform and stay consistent?' },
    { name: 'Flexibility', line: 'Adapt to diverse contexts and needs', ask: 'Does it work across sizes, inputs, text sizes, and abilities?' },
    { name: 'Simplicity', line: 'Be clear and direct', ask: 'Has every element earned its place?' },
    { name: 'Craft', line: 'Care about every detail', ask: 'Spacing, alignment, wording, animation: is it finished?' },
    { name: 'Delight', line: 'Make it human', ask: "Is there a feeling here, and is it the right one? Don't mistake delight for decoration." },
  ];
}
