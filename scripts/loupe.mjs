#!/usr/bin/env node
/**
 * loupe.mjs - the one entry point.
 *
 *   node scripts/loupe.mjs spec "SwiftUI settings screen" --screen tab-bars,sheets
 *   node scripts/loupe.mjs contrast "#999" "#fff" --size 17
 *   node scripts/loupe.mjs scan src/ --min-weight 2
 *   node scripts/loupe.mjs doc buttons --head 40
 *   node scripts/loupe.mjs about
 *   node scripts/loupe.mjs review --src src/ --pairs design/pairs.txt
 *
 * Every subcommand is a thin call into lib/, so the terminal and the DSH plugin cannot
 * disagree about a number or a rule.
 *
 * Exit codes: 0 success or all-pass, 1 findings or failures, 2 bad input.
 */

import { readFileSync } from 'node:fs';

import { ColorError, evaluate } from '../lib/contrast.js';
import { detectPack, rules as rulesDoc, specs as specsDoc, tokens as tokensDoc } from '../lib/data.js';
import { VERSION } from '../lib/index.js';
import {
  addFinding, createReview, findingFromContrast, findingFromSlop,
  ratingOf, toJson, toMarkdown, toText,
} from '../lib/report.js';
import { listReferences, planLoad, principles, readReference } from '../lib/repo.js';
import { formatScan, scanPath } from '../lib/slop.js';

const HELP = `loupe ${VERSION} - design review that names the binding spec first

Usage
  node scripts/loupe.mjs <command> [arguments] [options]

Commands
  spec <request>        Which spec is binding, and what to load before writing a finding
  contrast <fg> <bg>    WCAG contrast with the threshold the size implies
  scan <path>           Undecided-design patterns with path:line evidence
  doc <page>            Read one guidance page
  about                 Packs, provenance tags, rule families, what platforms don't publish
  review                Run every check against a source tree and print a report

Common options
  --pack <id>           apple | material | fluent | web
  --screen <slugs>      Comma-separated things on screen, for the load plan
  --size <pt>           Type size, for the contrast threshold
  --weight <w>          regular | medium | semibold | bold
  --ui                  Grade a non-text element (3:1)
  --min-weight <n>      Scan: 1 weak, 2 real, 3 strong
  --family <id>         Scan: undecided | borrowed | dishonest | craft
  --json                Machine-readable output
  --md                  Review: Markdown instead of plain text
  --src <path>          Review: source tree to scan
  --pairs <file>        Review: contrast pairs, one "fg bg [size] [weight]" per line
  --name <label>        Review: what to call the artifact
  -h, --help            This text

Exit codes: 0 success or all-pass, 1 findings or failures, 2 bad input.
`;

function fail(message) {
  process.stderr.write(`loupe: ${message}\n`);
  process.exit(2);
}

function parseArgs(argv) {
  const opts = {
    positional: [], pack: null, screen: [], sizePt: null, weight: null, ui: false,
    minWeight: 1, family: null, json: false, md: false, src: null, pairs: null,
    name: null, head: null, rules: null, help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const v = argv[i + 1];
      if (v === undefined) fail(`${arg} needs a value`);
      i += 1;
      return v;
    };
    switch (arg) {
      case '--pack': opts.pack = next(); break;
      case '--screen': opts.screen.push(...next().split(',').map((s) => s.trim()).filter(Boolean)); break;
      case '--size': opts.sizePt = Number(next()); break;
      case '--weight': opts.weight = next(); break;
      case '--ui': opts.ui = true; break;
      case '--min-weight': opts.minWeight = Number(next()); break;
      case '--family': opts.family = next(); break;
      case '--json': opts.json = true; break;
      case '--md': opts.md = true; break;
      case '--src': opts.src = next(); break;
      case '--pairs': opts.pairs = next(); break;
      case '--name': opts.name = next(); break;
      case '--head': opts.head = Number(next()); break;
      case '--rule': opts.rules = next().split(',').map((r) => r.trim()).filter(Boolean); break;
      case '--help': case '-h': opts.help = true; break;
      default:
        if (arg.startsWith('--')) fail(`unknown option ${arg}`);
        opts.positional.push(arg);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------

function cmdSpec(opts) {
  const request = opts.positional.slice(1).join(' ');
  const detected = detectPack(request, opts.pack);
  if (!detected.pack) {
    const packs = specsDoc().packs.map((p) => `${p.id} (${p.title})`).join(', ');
    fail(`no platform signal in that request. Pass --pack. Available: ${packs}`);
  }
  const plan = planLoad({ packId: detected.pack.id, screen: opts.screen });
  const also = (detected.alsoMatched || []).filter((id) => id !== detected.pack.id);

  if (opts.json) {
    process.stdout.write(JSON.stringify({
      pack: detected.pack.id, title: detected.pack.title,
      matched: detected.matched, alsoMatched: also,
      authority: detected.pack.authority, plan, principles: principles(),
    }, null, 2) + '\n');
    return 0;
  }
  const out = [
    `Binding spec: ${detected.pack.title}` +
      (detected.matched.length ? `  (matched: ${detected.matched.slice(0, 5).join(', ')})` : '  (explicit)'),
    `Authority:    ${detected.pack.authority}`,
    `Covers:       ${detected.pack.covers}`,
    '',
    `Load set (${plan.count} files):`,
    ...plan.files.map((f) => `  ${f}`),
  ];
  if (plan.note) out.push('', plan.note);
  if (also.length) out.push('', `Also matched: ${also.join(', ')} - a cross-platform build needs both packs.`);
  out.push('', 'Principles to filter through first:');
  for (const p of principles()) out.push(`  ${p.name.padEnd(13)} ${p.line}`);
  process.stdout.write(out.join('\n') + '\n');
  return 0;
}

function cmdContrast(opts) {
  const T = tokensDoc();
  let results = [];
  try {
    if (opts.pairs) {
      const text = readFileSync(opts.pairs, 'utf8');
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.replace(/#(?![0-9a-fA-F]{3,8}\b).*$/, '').trim();
        if (!line) continue;
        const [fg, bg, ...rest] = line.split(/\s+/);
        // Trailing tokens are optional and order-independent: \"ui\" is a flag, a number is
        // the type size, anything else is a weight. A size of 0 means \"unknown\".
        const asUi = rest.includes('ui');
        const sizeToken = rest.find((t) => t !== 'ui' && Number.isFinite(Number(t)));
        const weightToken = rest.find((t) => t !== 'ui' && !Number.isFinite(Number(t)));
        const size = sizeToken !== undefined && Number(sizeToken) > 0 ? Number(sizeToken) : undefined;
        const weight = weightToken;
        if (!fg || !bg) fail(`bad pair line: "${raw.trim()}"`);
        results.push(evaluate(fg, bg, {
          ui: opts.ui || asUi,
          sizePt: size ? Number(size) : opts.sizePt,
          weight: weight || opts.weight,
        }, T));
      }
    } else {
      const [, fg, bg] = opts.positional;
      if (!fg || !bg) fail('give a foreground and a background color');
      results = [evaluate(fg, bg, { ui: opts.ui, sizePt: opts.sizePt, weight: opts.weight }, T)];
    }
  } catch (error) {
    if (error instanceof ColorError) fail(error.message);
    throw error;
  }

  const failing = results.filter((r) => !r.pass);
  if (opts.json) {
    process.stdout.write(JSON.stringify(results.length === 1 ? results[0] : { results, failing: failing.length }, null, 2) + '\n');
    return failing.length ? 1 : 0;
  }
  for (const r of results) {
    const ratio = Number.isInteger(r.ratio) ? `${r.ratio}.0` : `${r.ratio}`;
    const need = Number.isInteger(r.required) ? `${r.required}.0` : `${r.required}`;
    process.stdout.write(`${r.foreground} on ${r.background}  ->  ${ratio}:1  ${r.pass ? 'PASS' : 'FAIL'}  (needs ${need}:1; ${r.reason})\n`);
    if (!r.pass) process.stdout.write(`  short by ${Math.abs(r.margin)} - darken the text or move the surface\n`);
    for (const a of r.assumptions) process.stdout.write(`  note: ${a}\n`);
  }
  if (results.length > 1) process.stdout.write(`\n${results.length - failing.length}/${results.length} pairs pass\n`);
  return failing.length ? 1 : 0;
}

function cmdScan(opts) {
  const target = opts.positional[1];
  if (!target) fail('give a directory or file to scan');
  const doc = rulesDoc();
  let ruleIds = opts.rules;
  if (opts.family) {
    const inFamily = doc.rules.filter((r) => r.family === opts.family).map((r) => r.id);
    ruleIds = ruleIds ? ruleIds.filter((id) => inFamily.includes(id)) : inFamily;
    if (ruleIds.length === 0) fail(`no rules in family "${opts.family}"`);
  }
  let result;
  try {
    result = scanPath(target, { rulesDoc: doc, minWeight: opts.minWeight, ruleIds, maxHitsPerRule: 200 });
  } catch {
    fail(`cannot read ${target}`);
  }
  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return result.totalHits ? 1 : 0;
  }
  process.stdout.write(formatScan(result) + '\n');
  return result.totalHits ? 1 : 0;
}

function cmdDoc(opts) {
  const page = opts.positional[1];
  if (!page) fail('give a page, such as "buttons", "specs/fluent", or "design-tokens"');
  const r = readReference(page, { maxChars: 400000 });
  if (!r.ok) fail(`${r.error}. ${r.hint}`);
  if (opts.json) {
    process.stdout.write(JSON.stringify(r, null, 2) + '\n');
    return 0;
  }
  const lines = r.text.split('\n');
  const limited = opts.head ? lines.slice(0, opts.head) : lines;
  process.stdout.write(`# ${r.path}  (${r.chars} chars${r.truncated ? ', truncated' : ''})\n\n`);
  process.stdout.write(limited.join('\n') + '\n');
  if (opts.head && lines.length > opts.head) {
    process.stdout.write(`\n... ${lines.length - opts.head} more lines (raise --head)\n`);
  }
  return 0;
}

function cmdAbout(opts) {
  const T = tokensDoc();
  const R = rulesDoc();
  const S = specsDoc();
  if (opts.json) {
    process.stdout.write(JSON.stringify({
      version: VERSION, packs: S.packs, provenance: T.provenance,
      unpublished: T.unpublished, families: R.families, ruleCount: R.rules.length,
    }, null, 2) + '\n');
    return 0;
  }
  const out = [`loupe ${VERSION}`, '', 'Packs:'];
  for (const p of S.packs) out.push(`  ${p.id.padEnd(9)} ${p.title}`);
  out.push('', 'Provenance tags (tag every finding):');
  for (const [k, v] of Object.entries(T.provenance)) out.push(`  ${k.padEnd(10)} ${v}`);
  out.push('', 'What Apple deliberately does not publish - do not invent these:');
  for (const item of T.unpublished.apple) out.push(`  - ${item}`);
  out.push('', `Rule families (${R.rules.length} rules):`);
  for (const [id, f] of Object.entries(R.families)) out.push(`  ${id.padEnd(10)} ${f.label}: ${f.meaning}`);
  out.push('', `References: ${listReferences().hig.length} HIG pages, 3 spec packs, 7 companions.`);
  process.stdout.write(out.join('\n') + '\n');
  return 0;
}

function cmdReview(opts) {
  const T = tokensDoc();
  const detected = detectPack(opts.name || '', opts.pack);
  const review = createReview({
    name: opts.name || 'Untitled',
    spec: detected.pack ? detected.pack.title : 'not determined',
    loaded: planLoad({ packId: detected.pack?.id }).files,
  });

  // Contrast pairs.
  if (opts.pairs) {
    let measured = 0;
    const text = readFileSync(opts.pairs, 'utf8');
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/#(?![0-9a-fA-F]{3,8}\b).*$/, '').trim();
      if (!line) continue;
      const parts = line.split(/\s+/);
        const [fg, bg, size, weight] = parts;
        // A trailing "ui" token grades the pair as a non-text element (WCAG 1.4.11).
        const asUi = parts.slice(4).includes('ui');
      if (!fg || !bg) continue;
      let r;
      try {
        r = evaluate(fg, bg, { ui: asUi, sizePt: size ? Number(size) : null, weight: weight || null }, T);
      } catch {
        continue;
      }
      measured += 1;
      if (!r.pass) addFinding(review, findingFromContrast(r));
    }
    review.measured.contrast = `${measured} pair(s)`;
  }

  // Source patterns.
  if (opts.src) {
    let result;
    try {
      result = scanPath(opts.src, { rulesDoc: rulesDoc(), minWeight: opts.minWeight, maxHitsPerRule: 3 });
    } catch {
      fail(`cannot read ${opts.src}`);
    }
    review.measured.scan = `${result.totalHits} hit(s) across ${result.groups.length} rule(s)`;
    for (const group of result.groups) {
      // One finding per rule, citing the first hit; the rest are in the scan output.
      const first = group.hits[0];
      const rule = rulesDoc().rules.find((r) => r.id === group.ruleId);
      addFinding(review, findingFromSlop({ ...first, ...rule, ruleId: rule.id }, { where: `${first.file}:${first.line}` }));
    }
  }

  if (review.findings.length === 0 && (!opts.pairs && !opts.src)) {
    fail('nothing to review: pass --src, --pairs, or both');
  }

  if (opts.json) {
    process.stdout.write(JSON.stringify(toJson(review), null, 2) + '\n');
    return review.findings.length ? 1 : 0;
  }
  process.stdout.write((opts.md ? toMarkdown(review) : toText(review)) + '\n');
  const critical = review.findings.filter((f) => f.severity === 'critical').length;
  return critical > 0 || review.findings.length > 0 ? 1 : 0;
}

// ---------------------------------------------------------------------------

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || opts.positional.length === 0) {
    process.stdout.write(HELP);
    return opts.help ? 0 : 2;
  }
  const command = opts.positional[0];
  switch (command) {
    case 'spec': return cmdSpec(opts);
    case 'contrast': return cmdContrast(opts);
    case 'scan': return cmdScan(opts);
    case 'doc': return cmdDoc(opts);
    case 'about': return cmdAbout(opts);
    case 'review': return cmdReview(opts);
    default: fail(`unknown command "${command}"; try --help`);
  }
  return 0;
}

process.exit(main());
