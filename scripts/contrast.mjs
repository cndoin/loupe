#!/usr/bin/env node
/**
 * contrast.mjs - WCAG contrast, computed rather than estimated.
 *
 * Thin CLI over lib/contrast.js. The math and the thresholds live in the engine so the
 * DSH plugin and this script cannot disagree.
 *
 *   node scripts/contrast.mjs "#999999" "#ffffff"
 *   node scripts/contrast.mjs "#595959" "#ffffff" --size 17 --weight regular
 *   node scripts/contrast.mjs "#767676" "#ffffff" --size 18
 *   node scripts/contrast.mjs "#333" "#eee" --json
 *   node scripts/contrast.mjs --pairs pairs.txt
 *   node scripts/contrast.mjs --palette "#111827,#ffffff,#6b7280,#f3f4f6"
 *   node scripts/contrast.mjs --ui "#949494" "#ffffff"
 *
 * Exit codes: 0 all pass, 1 at least one fails, 2 bad input.
 */

import { readFileSync } from 'node:fs';
import { tokens } from '../lib/data.js';
import { ColorError, evaluate, suggest } from '../lib/contrast.js';

const HELP = `contrast.mjs - WCAG contrast, computed

Usage
  node scripts/contrast.mjs <foreground> <background> [options]
  node scripts/contrast.mjs --pairs <file>
  node scripts/contrast.mjs --palette <c1,c2,...>

Options
  --size <pt>        type size in points; picks the 4.5:1 or 3:1 threshold
  --weight <w>       regular | medium | semibold | bold; bold lowers the threshold to 3:1
  --ui               grade as a non-text element (WCAG 1.4.11, 3:1)
  --json             machine-readable output
  --pairs <file>     one "fg bg [size] [weight]" pair per line; # comments allowed
  --palette <list>   every combination in a comma-separated color list
  -h, --help         this text

Colors: #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), or CSS named colors.
Thresholds come from data/tokens.json.

Exit codes: 0 all pass, 1 at least one fails, 2 bad input.
`;

function fail(message) {
  process.stderr.write(`contrast: ${message}\n`);
  process.exit(2);
}

function parseArgs(argv) {
  const opts = { positional: [], sizePt: null, weight: null, json: false, pairs: null, palette: null, ui: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const v = argv[i + 1];
      if (v === undefined) fail(`${arg} needs a value`);
      i += 1;
      return v;
    };
    switch (arg) {
      case '--size': opts.sizePt = Number(next()); break;
      case '--weight': opts.weight = next(); break;
      case '--json': opts.json = true; break;
      case '--pairs': opts.pairs = next(); break;
      case '--palette': opts.palette = next(); break;
      case '--ui': opts.ui = true; break;
      case '--help': case '-h': opts.help = true; break;
      default:
        if (arg.startsWith('--')) fail(`unknown option ${arg}`);
        opts.positional.push(arg);
    }
  }
  return opts;
}

function render(result, opts) {
  if (opts.json) return JSON.stringify(result, null, 2);
  const ratio = Number.isInteger(result.ratio) ? `${result.ratio}.0` : `${result.ratio}`;
  const need = Number.isInteger(result.required) ? `${result.required}.0` : `${result.required}`;
  const lines = [
    `${result.foreground} on ${result.background}  ->  ${ratio}:1  ${result.pass ? 'PASS' : 'FAIL'} ` +
      `(needs ${need}:1; ${result.reason})`,
  ];
  if (!result.pass) {
    const hint = suggest(result);
    if (hint) lines.push(`  ${hint}`);
  }
  for (const note of result.assumptions) lines.push(`  note: ${note}`);
  if (result.assumptions.length) {
    lines.push(`  rendered as ${result.foregroundRendered} on ${result.backgroundRendered}`);
  }
  return lines.join('\n');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }

  const T = tokens();
  let results = [];

  try {
    if (opts.palette) {
      const colors = opts.palette.split(',').map((c) => c.trim()).filter(Boolean);
      if (colors.length < 2) fail('--palette needs at least two colors');
      for (let i = 0; i < colors.length; i += 1) {
        for (let j = 0; j < colors.length; j += 1) {
          if (i !== j) results.push(evaluate(colors[i], colors[j], opts, T));
        }
      }
    } else if (opts.pairs) {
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
          ...opts,
          ui: opts.ui || asUi,
          sizePt: size ? Number(size) : opts.sizePt,
          weight: weight || opts.weight,
        }, T));
      }
    } else {
      const [fg, bg] = opts.positional;
      if (!fg || !bg) {
        process.stderr.write(HELP);
        fail('give a foreground and a background color');
      }
      results = [evaluate(fg, bg, opts, T)];
    }
  } catch (error) {
    if (error instanceof ColorError) fail(error.message);
    throw error;
  }

  const failing = results.filter((r) => !r.pass);
  if (opts.json) {
    const payload = results.length === 1
      ? results[0]
      : { results, failing: failing.length, passed: results.length - failing.length, total: results.length };
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } else {
    for (const r of results) process.stdout.write(render(r, opts) + '\n');
    if (results.length > 1) {
      process.stdout.write(`\n${results.length - failing.length}/${results.length} pairs pass\n`);
    }
  }
  return failing.length === 0 ? 0 : 1;
}

process.exit(main());
