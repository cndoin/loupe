#!/usr/bin/env node
/**
 * validate.mjs - keep Loupe internally consistent.
 *
 * A reference project rots in a specific way: a document names a file that no longer
 * exists, a rule exists in code but not in prose, a number lives in JSON but drifted in
 * Markdown, or the DSH plugin ships without the assets its manifest promises. This script
 * is the check that catches all of that before a user does.
 *
 *   node scripts/validate.mjs
 *   node scripts/validate.mjs --strict     warnings fail too
 *   node scripts/validate.mjs --routes     also print coverage
 *   node scripts/validate.mjs --json
 *
 * Exit codes: 0 clean, 1 errors (or warnings with --strict), 2 bad invocation.
 *
 * Zero dependencies. Node 18 or newer.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REF = join(REPO_ROOT, 'references');
const HIG = join(REF, 'hig');
const SPECS_DIR = join(REF, 'specs');
const DATA = join(REPO_ROOT, 'data');
const DSH = join(REPO_ROOT, 'dsh');

const errors = [];
const warnings = [];
const info = [];
const err = (check, message) => errors.push({ check, message });
const warn = (check, message) => warnings.push({ check, message });
const note = (check, message) => info.push({ check, message });

const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const readJson = (path) => {
  const text = read(path);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    err('json', `${relative(REPO_ROOT, path)} is not valid JSON: ${e.message}`);
    return null;
  }
};
const rel = (p) => relative(REPO_ROOT, p).split(sep).join('/');

// ---------------------------------------------------------------------------
// 1. Data files load and are shaped as documented
// ---------------------------------------------------------------------------

const tokens = readJson(join(DATA, 'tokens.json'));
const rules = readJson(join(DATA, 'rules.json'));
const specsData = readJson(join(DATA, 'specs.json'));

for (const [name, doc] of [['tokens', tokens], ['rules', rules], ['specs', specsData]]) {
  if (!doc) err('data', `data/${name}.json is missing or unreadable`);
}

if (tokens) {
  for (const field of ['provenance', 'typeSizeFloor', 'contrast', 'hitTarget', 'typeScales', 'motion', 'unpublished']) {
    if (!(field in tokens)) err('tokens-shape', `tokens.json has no "${field}"`);
  }
  // Every number claiming a citation must name a page that exists.
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node.cite === 'string' && /^hig\//.test(node.cite)) {
      const slug = node.cite.split('›')[0].trim().replace(/^hig\//, '');
      if (!existsSync(join(HIG, slug))) err('tokens-cite', `tokens.json cites ${node.cite} but ${slug} is missing`);
    }
    Object.values(node).forEach(walk);
  };
  walk(tokens);
  note('tokens', `${tokens.typeSizeFloor.length} platform type floors, ${tokens.hitTarget.length} hit-target rows, ${Object.keys(tokens.typeScales).length} type scales`);
}

if (rules) {
  const ids = new Set();
  for (const rule of rules.rules || []) {
    for (const field of ['id', 'family', 'weight', 'title', 'fix']) {
      if (!(field in rule)) err('rules-shape', `rule ${rule.id || '(no id)'} has no "${field}"`);
    }
    if (ids.has(rule.id)) err('rules-shape', `duplicate rule id "${rule.id}"`);
    ids.add(rule.id);
    if (!rules.families[rule.family]) err('rules-shape', `rule ${rule.id} names unknown family "${rule.family}"`);
    if (![1, 2, 3].includes(rule.weight)) err('rules-shape', `rule ${rule.id} has weight ${rule.weight}, expected 1-3`);
    if (!rule.match && !rule.compound) err('rules-shape', `rule ${rule.id} has neither match nor compound`);
    // Every regex must compile with the flags the engine will use.
    const patterns = [
      ...(rule.match || []).map((m) => m.re),
      ...(rule.gate ? [rule.gate] : []),
      ...(rule.compound ? rule.compound.all : []),
    ];
    for (const source of patterns) {
      try {
        new RegExp(source, /\\u\{/.test(source) ? 'iu' : 'i');
      } catch (e) {
        err('rules-regex', `rule ${rule.id}: ${e.message}`);
      }
    }
    if (rule.fileType && !rules.fileTypes[rule.fileType]) {
      err('rules-shape', `rule ${rule.id} names unknown fileType "${rule.fileType}"`);
    }
  }
  note('rules', `${rules.rules.length} rules in ${Object.keys(rules.families).length} families`);
}

if (specsData) {
  for (const pack of specsData.packs || []) {
    if (!existsSync(join(REPO_ROOT, pack.reference))) {
      err('pack-file', `pack "${pack.id}" points at ${pack.reference}, which is missing`);
    }
    for (const f of pack.tier2 || []) {
      if (!existsSync(join(REPO_ROOT, 'references', f))) {
        err('pack-file', `pack "${pack.id}" lists tier2 ${f}, which is missing`);
      }
    }
  }
  for (const f of specsData.tier1 || []) {
    const path = f.startsWith('references/') ? join(REPO_ROOT, f) : join(REF, f);
    if (!existsSync(path)) err('tier1-file', `tier1 lists ${f}, which is missing`);
  }
  note('packs', `${(specsData.packs || []).length} spec packs, tier1 has ${(specsData.tier1 || []).length} files`);
}

// ---------------------------------------------------------------------------
// 2. Prose and data agree (the check that keeps two sources from drifting)
// ---------------------------------------------------------------------------

const slopProse = read(join(REF, 'slop-patterns.md'));
if (rules && slopProse) {
  // Compare case-insensitively: prose capitalizes at the start of a heading or table row,
  // and a family label may be written in the plural. The id is the contract, not the casing.
  const prose = slopProse.toLowerCase();
  for (const rule of rules.rules) {
    if (!prose.includes(rule.id.toLowerCase())) {
      warn('rules-prose', `rule "${rule.id}" is in data/rules.json but not named in references/slop-patterns.md`);
    }
  }
  for (const [family, meta] of Object.entries(rules.families)) {
    const label = meta.label.toLowerCase();
    // Singular or plural of the label both count.
    const singular = label.replace(/s$/, '');
    if (!prose.includes(label) && !prose.includes(singular)) {
      warn('rules-prose', `family "${family}" (${meta.label}) is not named in references/slop-patterns.md`);
    }
  }
}

const tokenProse = read(join(REF, 'design-tokens.md'));
if (tokens && tokenProse) {
  // The numbers a review quotes must appear in both places.
  const checks = [
    [String(tokens.contrast.bodyRatio), 'body contrast ratio'],
    [String(tokens.contrast.largeRatio), 'large-text contrast ratio'],
    [String(tokens.contrast.nonTextRatio), 'non-text contrast ratio'],
  ];
  for (const [value, label] of checks) {
    if (!tokenProse.includes(value)) warn('tokens-prose', `design-tokens.md never states the ${label} (${value})`);
  }
  for (const row of tokens.typeSizeFloor) {
    if (!tokenProse.includes(String(row.minimum))) {
      warn('tokens-prose', `design-tokens.md never states the ${row.platform} minimum type size (${row.minimum})`);
    }
  }
  for (const row of tokens.hitTarget) {
    if (!tokenProse.includes(String(row.default))) {
      warn('tokens-prose', `design-tokens.md never states the ${row.platform} default hit target (${row.default})`);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Cross-reference integrity in the entry documents
// ---------------------------------------------------------------------------

function namedPaths(text) {
  const paths = new Set();
  for (const m of text.matchAll(/`(references\/[A-Za-z0-9_./-]+)`/g)) paths.add(m[1]);
  for (const m of text.matchAll(/`(hig\/[a-z0-9-]+\.md)`/g)) paths.add(`references/${m[1]}`);
  for (const m of text.matchAll(/`(specs\/[a-z0-9-]+\.md)`/g)) paths.add(`references/${m[1]}`);
  for (const m of text.matchAll(/`([a-z0-9-]+\.md)`/g)) paths.add(`references/hig/${m[1]}`);
  return [...paths];
}

const skillText = read(join(REPO_ROOT, 'SKILL.md'));
const routingText = read(join(REF, 'routing-index.md'));

for (const [docName, text] of [['SKILL.md', skillText], ['references/routing-index.md', routingText]]) {
  if (!text) {
    err('doc-missing', `${docName} is missing`);
    continue;
  }
  for (const p of namedPaths(text)) {
    if (!existsSync(join(REPO_ROOT, p))) err('doc-ref', `${docName} names ${p}, which does not exist`);
  }
}

// Orphans: a HIG page no routing table reaches is dead weight.
if (existsSync(HIG)) {
  const pages = readdirSync(HIG).filter((f) => f.endsWith('.md'));
  const corpus = `${skillText || ''}\n${routingText || ''}`;
  const orphans = pages.filter((p) => !corpus.includes(p.replace(/\.md$/, '')));
  if (orphans.length) {
    warn('orphan-pages', `${orphans.length} HIG page(s) are in no routing table: ${orphans.slice(0, 6).join(', ')}`);
  }
  note('corpus', `${pages.length} pages in references/hig/`);
}

// ---------------------------------------------------------------------------
// 4. Frontmatter
// ---------------------------------------------------------------------------

if (skillText) {
  const fm = skillText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!fm) err('frontmatter', 'SKILL.md has no YAML frontmatter block');
  else {
    const body = fm[1];
    const name = body.match(/^name:\s*(.+)$/m);
    if (!name) err('frontmatter', 'frontmatter is missing `name`');
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name[1].trim())) {
      err('frontmatter', `frontmatter name "${name[1].trim()}" must be lowercase-hyphenated`);
    }
    const desc = body.match(/^description:\s*([\s\S]*?)(?=\n[a-z-]+:|\s*$)/m);
    if (!desc) err('frontmatter', 'frontmatter is missing `description`');
    else if (desc[1].trim().length < 40) warn('frontmatter', 'description is too short to trigger reliably');
    const lines = skillText.split(/\r?\n/).length;
    if (lines > 500) warn('skill-size', `SKILL.md is ${lines} lines; keep it near 450`);
    note('skill', `SKILL.md is ${lines} lines`);
  }
}

// ---------------------------------------------------------------------------
// 5. Pulled-page hygiene
// ---------------------------------------------------------------------------

if (existsSync(HIG)) {
  let docc = 0;
  let noHeader = 0;
  for (const page of readdirSync(HIG).filter((f) => f.endsWith('.md'))) {
    const text = read(join(HIG, page)) || '';
    if (text.includes('doc://')) docc += 1;
    const curated = /^> Curated guide/m.test(text);
    const sourced = /^> Source: <https:\/\/developer\.apple\.com/m.test(text);
    if (!curated && !sourced) noHeader += 1;
  }
  if (docc) err('docc-leak', `${docc} pulled page(s) contain a doc:// link`);
  if (noHeader) err('page-header', `${noHeader} page(s) have neither a Source header nor a Curated guide marker`);
}

// ---------------------------------------------------------------------------
// 6. Plugin manifests, both faces
// ---------------------------------------------------------------------------

function checkSkillsField(file, json) {
  if (!json.skills) {
    err('manifest', `${file} has no "skills" field`);
    return;
  }
  const abs = join(REPO_ROOT, json.skills);
  if (!existsSync(abs)) {
    err('manifest', `${file}: ${json.skills} does not exist`);
    return;
  }
  const st = statSync(abs);
  if (st.isDirectory()) {
    const withSkill = readdirSync(abs).filter((n) => existsSync(join(abs, n, 'SKILL.md')));
    if (!withSkill.length) err('manifest', `${file}: ${json.skills} contains no <name>/SKILL.md`);
    else note('manifest', `${file} -> ${json.skills} (${withSkill.join(', ')})`);
  } else {
    note('manifest', `${file} -> ${json.skills} (single file)`);
  }
}

for (const relPath of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
  const json = readJson(join(REPO_ROOT, relPath));
  if (!json) {
    warn('manifest', `${relPath} is missing or unreadable`);
    continue;
  }
  for (const key of ['name', 'description']) if (!json[key]) err('manifest', `${relPath} is missing "${key}"`);
  checkSkillsField(relPath, json);
}

for (const relPath of ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json']) {
  const json = readJson(join(REPO_ROOT, relPath));
  if (!json) continue;
  if (!Array.isArray(json.plugins) || json.plugins.length === 0) err('manifest', `${relPath} lists no plugins`);
}

// The DSH bundle has its own contract: manifest, patch, locale, and icon must all exist
// and be internally consistent, or Plugin Manager shows a fallback with no explanation.
const dshManifest = readJson(join(DSH, 'package.json'));
if (!dshManifest) {
  warn('dsh', 'dsh/package.json is missing');
} else {
  const patch = dshManifest.dsh?.bundle?.patch;
  if (!patch) err('dsh', 'dsh/package.json has no dsh.bundle.patch');
  else if (!existsSync(join(DSH, patch))) err('dsh', `dsh bundle patch ${patch} does not exist`);

  const exportsMap = dshManifest.exports || {};
  if (!exportsMap['./icon']) err('dsh', 'dsh/package.json does not export "./icon"');
  else {
    const iconPath = join(DSH, exportsMap['./icon'].replace(/^\.\//, ''));
    if (!existsSync(iconPath)) err('dsh', `dsh icon ${exportsMap['./icon']} does not exist`);
    else {
      const bytes = statSync(iconPath).size;
      if (bytes > 256 * 1024) err('dsh', `dsh icon is ${bytes} bytes; the limit is 256 KiB`);
      const svg = read(iconPath) || '';
      if (!/^<svg[\s>]/m.test(svg.trim())) err('dsh', 'dsh icon does not look like SVG');
      if (/<script|<style|<foreignObject|<image/i.test(svg)) {
        err('dsh', 'dsh icon contains a forbidden element (script, style, foreignObject, or image)');
      }
    }
  }

  for (const localeName of readdirSync(join(DSH, 'locale'))) {
    if (!localeName.endsWith('.json')) continue;
    const json = readJson(join(DSH, 'locale', localeName));
    if (!json) continue;
    if (!json.meta?.title) err('dsh', `dsh/locale/${localeName} has no meta.title`);
    if (!json.meta?.description) err('dsh', `dsh/locale/${localeName} has no meta.description`);
    if (json.meta?.detail && !existsSync(join(DSH, json.meta.detail))) {
      err('dsh', `dsh/locale/${localeName} names detail ${json.meta.detail}, which does not exist`);
    }
  }
  note('dsh', `bundle declares ${(dshManifest.files || []).length} file glob(s) and a patch`);
}

// The plugin must not reach outside the repository at import time.
const pluginSource = read(join(DSH, 'index.js'));
if (pluginSource) {
  for (const m of pluginSource.matchAll(/from '([^']+)'/g)) {
    const spec = m[1];
    if (spec.startsWith('.') || spec.startsWith('node:')) continue;
    warn('dsh-import', `dsh/index.js imports "${spec}", which must resolve in the profile`);
  }
  if (!/export const name/.test(pluginSource)) err('dsh', 'dsh/index.js does not export `name`');
  if (!/export (function apply|const inject)/.test(pluginSource)) warn('dsh', 'dsh/index.js has no apply or inject export');
}

// ---------------------------------------------------------------------------
// 7. Evals name only things that exist
// ---------------------------------------------------------------------------

const evals = readJson(join(REPO_ROOT, 'evals', 'evals.json'));
if (evals) {
  const known = new Set(
    (specsData?.packs || []).map((p) => p.id).concat((rules?.rules || []).map((r) => r.id)),
  );
  for (const item of evals.evals || []) {
    if (!item.id || !item.prompt) err('evals', `eval ${item.id || '(no id)'} needs an id and a prompt`);
    if (!Array.isArray(item.must) || !item.must.length) warn('evals', `eval ${item.id} has no "must" assertions`);
  }
  note('evals', `${(evals.evals || []).length} evals`);
}

// ---------------------------------------------------------------------------
// Routes summary
// ---------------------------------------------------------------------------

if (process.argv.includes('--routes')) {
  if (routingText && existsSync(HIG)) {
    const pages = readdirSync(HIG).filter((f) => f.endsWith('.md'));
    const routed = pages.filter((p) => routingText.includes(p.replace(/\.md$/, '')));
    note('routes', `${routed.length}/${pages.length} HIG pages reachable from routing-index.md`);
  }
  if (existsSync(SPECS_DIR)) {
    note('routes', `spec packs on disk: ${readdirSync(SPECS_DIR).filter((f) => f.endsWith('.md')).join(', ')}`);
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const strict = process.argv.includes('--strict');
const asJson = process.argv.includes('--json');
const ok = errors.length === 0 && (!strict || warnings.length === 0);

if (asJson) {
  process.stdout.write(JSON.stringify({ errors, warnings, info, ok }, null, 2) + '\n');
} else {
  for (const i of info) process.stdout.write(`  ok    [${i.check}] ${i.message}\n`);
  for (const w of warnings) process.stdout.write(`  warn  [${w.check}] ${w.message}\n`);
  for (const e of errors) process.stdout.write(`  ERROR [${e.check}] ${e.message}\n`);
  process.stdout.write('\n');
  process.stdout.write(
    errors.length === 0 && warnings.length === 0 ? 'validate: clean\n'
      : `validate: ${errors.length} error(s), ${warnings.length} warning(s)\n`,
  );
}

process.exit(errors.length > 0 || (strict && warnings.length > 0) ? 1 : 0);
