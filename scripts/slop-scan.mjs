#!/usr/bin/env node
/**
 * slop-scan.mjs - find the places a design was never decided, with evidence.
 *
 * Thin CLI over lib/slop.js. The rules live in data/rules.json so this script, the DSH
 * plugin, and any other host share one definition.
 *
 *   node scripts/slop-scan.mjs src/
 *   node scripts/slop-scan.mjs app/src --json > slop.json
 *   node scripts/slop-scan.mjs . --ignore node_modules,dist,build,.next,coverage
 *   node scripts/slop-scan.mjs . --min-weight 3
 *   node scripts/slop-scan.mjs . --rule palette-acid-accent,emoji-as-icon
 *   node scripts/slop-scan.mjs --explain hero-gradient
 *   node scripts/slop-scan.mjs --list-rules
 *
 * A hit is a lead, not a finding.
 * Exit codes: 0 no hits at or above the threshold, 1 hits found, 2 bad input.
 */

import { rules as rulesDoc } from '../lib/data.js';
import { compileRules, formatScan, scanPath } from '../lib/slop.js';
import { DEFAULT_IGNORE_NAMES } from '../lib/constants.js';

const HELP = `slop-scan.mjs - locate undecided design, with path:line evidence

Usage
  node scripts/slop-scan.mjs <dir-or-file> [options]

Options
  --rule <ids>        comma-separated rule ids to run (default: all)
  --min-weight <n>    1 weak, 2 real, 3 strong (default 1)
  --ignore <names>    extra directory names to skip, comma-separated
  --max-hits <n>      cap hits printed per rule (default 200)
  --json              machine-readable output
  --list-rules        print every rule id with weight and family
  --explain <id>      what a rule means, and what to do instead
  -h, --help          this text

A hit is a lead, not a finding. Open the file, confirm what it renders, then write
the finding with the pattern and its fix from references/slop-patterns.md.

Exit codes: 0 no hits at or above the threshold, 1 hits found, 2 bad input.
`;

function fail(message) {
  process.stderr.write(`slop-scan: ${message}\n`);
  process.exit(2);
}

function parseArgs(argv) {
  const opts = {
    root: null, json: false, minWeight: 1, rules: null,
    ignore: new Set(DEFAULT_IGNORE_NAMES), explain: null, listRules: false,
    maxHitsPerRule: 200, quiet: false,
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
      case '--json': opts.json = true; break;
      case '--min-weight': opts.minWeight = Number(next()); break;
      case '--rule': opts.rules = next().split(',').map((r) => r.trim()).filter(Boolean); break;
      case '--ignore': for (const name of next().split(',')) opts.ignore.add(name.trim()); break;
      case '--explain': opts.explain = next(); break;
      case '--list-rules': opts.listRules = true; break;
      case '--max-hits': opts.maxHitsPerRule = Number(next()); break;
      case '--quiet': opts.quiet = true; break;
      case '--help': case '-h': opts.help = true; break;
      default:
        if (arg.startsWith('--')) fail(`unknown option ${arg}`);
        opts.root = arg;
    }
  }
  return opts;
}

function printRules(doc) {
  const byFamily = new Map();
  for (const rule of doc.rules) {
    if (!byFamily.has(rule.family)) byFamily.set(rule.family, []);
    byFamily.get(rule.family).push(rule);
  }
  for (const [family, list] of byFamily) {
    process.stdout.write(`\n${doc.families[family]?.label || family}\n`);
    process.stdout.write(`  ${doc.families[family]?.meaning || ''}\n`);
    for (const rule of list.sort((a, b) => b.weight - a.weight)) {
      process.stdout.write(`  [w${rule.weight}] ${rule.id.padEnd(26)} ${rule.title}\n`);
    }
  }
  process.stdout.write(`\n${doc.rules.length} rules from data/rules.json\n`);
}

function printExplain(doc, id) {
  const rule = doc.rules.find((r) => r.id === id);
  if (!rule) fail(`no such rule "${id}"; try --list-rules`);
  const family = doc.families[rule.family];
  process.stdout.write(`${rule.id}  [weight ${rule.weight}, ${family.label}]\n\n${rule.title}\n\n`);
  process.stdout.write(`Why it matters\n  ${family.meaning}\n\n`);
  process.stdout.write(`What to do instead\n  ${rule.fix}\n\n`);
  process.stdout.write(`The family's fix\n  ${family.fix}\n`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const doc = rulesDoc();

  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (opts.listRules) {
    printRules(doc);
    return 0;
  }
  if (opts.explain) {
    printExplain(doc, opts.explain);
    return 0;
  }
  if (!opts.root) {
    process.stderr.write(HELP);
    fail('give a directory or file to scan');
  }
  if (opts.rules) {
    const known = new Set(doc.rules.map((r) => r.id));
    const unknown = opts.rules.filter((r) => !known.has(r));
    if (unknown.length) fail(`unknown rule id(s): ${unknown.join(', ')}; try --list-rules`);
  }

  let result;
  try {
    result = scanPath(opts.root, {
      rulesDoc: doc,
      minWeight: opts.minWeight,
      ruleIds: opts.rules,
      maxHitsPerRule: opts.maxHitsPerRule,
    });
  } catch {
    fail(`cannot read ${opts.root}`);
  }

  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return result.totalHits ? 1 : 0;
  }

  if (result.totalHits === 0 && opts.quiet) return 0;
  process.stdout.write(formatScan(result) + '\n');
  if (result.totalHits) {
    process.stdout.write('Patterns and fixes: references/slop-patterns.md   Detail: --explain <rule>\n');
  }
  return result.totalHits ? 1 : 0;
}

process.exit(main());
