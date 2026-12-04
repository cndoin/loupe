/**
 * lib/slop.js - the lint engine, compiled from data/rules.json.
 *
 * Rules live in data so the CLI, the DSH plugin, and any future host share one
 * definition of what "undecided design" means. This module only knows how to turn a
 * rule record into hits; it holds no patterns of its own.
 *
 * A hit is a lead, not a finding. The caller decides how to present it.
 */

import { lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_DEPTH = 24;

const TEXT_EXT = new Set([
  '.css', '.scss', '.sass', '.less', '.styl', '.html', '.htm', '.vue', '.svelte',
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.dart', '.swift', '.kt', '.kts',
  '.java', '.xml', '.json', '.md', '.mdx', '.svg', '.astro', '.php', '.rb',
]);

const DEFAULT_IGNORE = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit',
  'coverage', 'vendor', 'Pods', '.build', 'DerivedData', '.gradle', '.idea',
  'target', 'bin', 'obj', '.venv', 'venv', '__pycache__', '.cache',
]);

/**
 * Compile one rule pattern. A pattern that uses `\u{...}` code-point escapes needs the
 * `u` flag or the engine reads them as literal text; a character class also needs its
 * ranges in ascending order, which data/rules.json must respect.
 */
function compileOne(source) {
  const needsUnicode = /\\u\{/.test(source);
  const flags = needsUnicode ? 'iu' : 'i';
  try {
    return new RegExp(source, flags);
  } catch (error) {
    throw new Error(`bad pattern ${JSON.stringify(source)} (${flags}): ${error.message}`);
  }
}

/** Compile rules.json into runtime scanners once. */
export function compileRules(rulesDoc) {
  const fileTypeRes = {};
  for (const [name, source] of Object.entries(rulesDoc.fileTypes)) {
    fileTypeRes[name] = compileOne(source);
  }
  return rulesDoc.rules.map((rule) => ({
    ...rule,
    fileRe: rule.fileType ? fileTypeRes[rule.fileType] : null,
    matchRes: (rule.match || []).map((m) => ({ re: compileOne(m.re), note: m.note || null })),
    gateRe: rule.gate ? new RegExp(rule.gate, 'gi') : null,
    companionRe: rule.fileCompanion ? new RegExp(rule.fileCompanion, 'i') : null,
    compoundRes: rule.compound
      ? { all: rule.compound.all.map(compileOne), block: new RegExp(rule.compound.block, 'g') }
      : null,
  }));
}

function isCommentLine(line, ext) {
  const t = line.trim();
  if (!t) return true;
  if (ext === '.md' || ext === '.mdx') return false;
  if (['.html', '.xml', '.svg', '.vue', '.svelte'].includes(ext)) return t.startsWith('<!--');
  if (['.css', '.scss', '.sass', '.less', '.styl'].includes(ext)) {
    return t.startsWith('/*') || t.startsWith('*') || t.startsWith('//');
  }
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('#');
}

/**
 * A minified bundle or a build output is not reviewable source. Without this,
 * a production tree's generated files dominate the report and reviewers stop
 * trusting it.
 */
export function isGeneratedSource(file, text, genCfg) {
  const normalized = file.split(sep).join('/');
  if (new RegExp(genCfg.pathPattern, 'i').test(normalized)) return true;
  const lines = text.split(/\r?\n/);
  if (lines.length <= genCfg.maxFewLines && text.length > genCfg.maxFewLinesChars) return true;
  return lines.reduce((max, l) => (l.length > max ? l.length : max), 0) > genCfg.maxSingleLineChars;
}

/** Scan one file's text against compiled rules. */
export function scanText(file, text, rules, genCfg) {
  const ext = extname(file).toLowerCase();
  const lines = text.split(/\r?\n/);
  const hits = [];

  for (const rule of rules) {
    if (rule.fileRe && !rule.fileRe.test(file)) continue;

    // Fire only when the documented companion is absent from the whole file.
    if (rule.companionRe) {
      const primary = rule.matchRes.some((m) => m.re.test(text));
      if (primary && !rule.companionRe.test(text)) {
        const at = lines.findIndex((l) => rule.matchRes.some((m) => m.re.test(l)));
        hits.push({
          ruleId: rule.id, family: rule.family, weight: rule.weight, title: rule.title,
          file, line: at >= 0 ? at + 1 : 1,
          note: `no ${rule.fileCompanion} branch in this file`,
          snippet: (lines[at] || '').trim().slice(0, 200),
        });
      }
      continue;
    }

    // Gate: a first signal must reach minCount before the rule applies at all.
    if (rule.gateRe) {
      const found = (text.match(rule.gateRe) || []).length;
      if (found < (rule.minCount || 1)) continue;
    }

    // Compound: every declaration inside one rule block.
    if (rule.compoundRes) {
      const blocks = text.match(rule.compoundRes.block) || [];
      const block = blocks.find((b) => rule.compoundRes.all.every((re) => re.test(b)));
      if (block) {
        const line = (text.slice(0, text.indexOf(block)).match(/\n/g) || []).length + 1;
        hits.push({
          ruleId: rule.id, family: rule.family, weight: rule.weight, title: rule.title,
          file, line, note: 'border + shadow + radius in one rule',
          snippet: block.replace(/\s+/g, ' ').trim().slice(0, 200),
        });
      }
      continue;
    }

    if (rule.matchRes.length === 0) continue;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (isCommentLine(line, ext) && ext !== '.md' && ext !== '.mdx') continue;
      const m = rule.matchRes.find((r) => r.re.test(line));
      if (!m) continue;
      hits.push({
        ruleId: rule.id, family: rule.family, weight: rule.weight, title: rule.title,
        file, line: i + 1, note: m.note,
        snippet: line.trim().slice(0, 200),
      });
    }
  }

  return hits;
}

/** Collect candidate files under a path. */
export function collectFiles(target, { ignore = DEFAULT_IGNORE, maxFiles = 20000 } = {}) {
  const files = [];
  const walk = (dir, depth) => {
    if (depth > MAX_DEPTH || files.length >= maxFiles) return;
    let entries;
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      if (ignore.has(name) || files.length >= maxFiles) continue;
      const full = join(dir, name);
      let st;
      try {
        st = lstatSync(full);
      } catch {
        continue;
      }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) walk(full, depth + 1);
      else if (st.isFile() && TEXT_EXT.has(extname(name).toLowerCase()) && st.size <= MAX_FILE_BYTES) {
        files.push(full);
      }
    }
  };

  const st = statSync(target);
  if (st.isDirectory()) walk(target, 0);
  else if (st.isFile()) files.push(target);
  return files;
}

/**
 * Scan a path. Returns grouped, ranked results plus the skip count, so a caller can
 * report coverage honestly instead of implying it read everything.
 *
 * A path that does not exist returns an empty result rather than throwing: a review tool
 * is asked about paths that may be wrong, and a caller needs to distinguish "nothing
 * found" from "I could not look". `scanned.exists` carries that distinction.
 */
export function scanPath(target, { rulesDoc, cwd = process.cwd(), minWeight = 1, ruleIds = null, maxHitsPerRule = 200 } = {}) {
  const rules = compileRules(rulesDoc).filter((r) => {
    if (r.weight < minWeight) return false;
    if (ruleIds && !ruleIds.includes(r.id)) return false;
    return true;
  });

  let exists = false;
  try {
    const s = statSync(target);
    exists = s.isDirectory() || s.isFile();
  } catch {
    exists = false;
  }
  if (!exists) {
    return {
      scanned: { root: target, files: 0, skippedGenerated: 0, exists: false },
      totalHits: 0,
      groups: [],
      byWeight: { 1: 0, 2: 0, 3: 0 },
      rulesRun: rules.length,
    };
  }

  const files = collectFiles(target);
  const allHits = [];
  let skippedGenerated = 0;

  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (isGeneratedSource(file, text, rulesDoc.generatedFiles)) {
      skippedGenerated += 1;
      continue;
    }
    const hits = scanText(file, text, rules, rulesDoc.generatedFiles);
    for (const hit of hits) {
      allHits.push({ ...hit, file: relative(cwd, hit.file).split(sep).join('/') });
    }
  }

  const grouped = new Map();
  for (const hit of allHits) {
    if (!grouped.has(hit.ruleId)) grouped.set(hit.ruleId, []);
    grouped.get(hit.ruleId).push(hit);
  }

  const groups = [...grouped.entries()]
    .map(([ruleId, hits]) => ({
      ruleId,
      family: hits[0].family,
      weight: hits[0].weight,
      title: hits[0].title,
      count: hits.length,
      hits: hits.slice(0, maxHitsPerRule),
      omitted: Math.max(0, hits.length - maxHitsPerRule),
    }))
    .sort((a, b) => b.weight - a.weight || b.count - a.count);

  return {
    scanned: { root: target, files: files.length, skippedGenerated },
    totalHits: allHits.length,
    groups,
    byWeight: {
      3: groups.filter((g) => g.weight === 3).length,
      2: groups.filter((g) => g.weight === 2).length,
      1: groups.filter((g) => g.weight === 1).length,
    },
  };
}

/** Plain-text render for a terminal. */
export function formatScan(result) {
  const { scanned, totalHits, groups, byWeight } = result;
  if (totalHits === 0) {
    return `loupe scan: ${scanned.files} files, no hits` +
      (scanned.skippedGenerated ? `, ${scanned.skippedGenerated} generated files skipped` : '') +
      '\nNothing found is not proof of craft. Run the checklist in references/slop-patterns.md.';
  }
  const out = [];
  out.push(`loupe scan: ${scanned.files} files, ${totalHits} hits across ${groups.length} rules ` +
    `(${byWeight[3]} strong, ${byWeight[2]} real, ${byWeight[1]} weak)` +
    (scanned.skippedGenerated ? `, ${scanned.skippedGenerated} generated files skipped` : ''));
  for (const g of groups) {
    out.push('');
    out.push(`[w${g.weight}] ${g.ruleId}  ${g.count} hit${g.count === 1 ? '' : 's'}  (${g.family})`);
    out.push(`      ${g.title}`);
    for (const hit of g.hits) {
      out.push(`      ${hit.file}:${hit.line}${hit.note ? `  (${hit.note})` : ''}`);
      if (hit.snippet) out.push(`        ${hit.snippet}`);
    }
    if (g.omitted) out.push(`      ... ${g.omitted} more`);
  }
  out.push('');
  out.push('A hit is a lead. Open the file, confirm what it renders, then write the finding.');
  return out.join('\n');
}
