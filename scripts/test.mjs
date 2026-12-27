#!/usr/bin/env node
/**
 * test.mjs - the regression suite.
 *
 * A design-review tool is only worth trusting if its numbers do not drift. Every value
 * below was measured, not chosen: the contrast figures are WCAG's own, the scanner counts
 * come from the committed fixture, and the detected-pack cases are the four platforms the
 * skill claims to route. When a change moves one of them, this fails loudly.
 *
 *   node scripts/test.mjs
 *   node scripts/test.mjs --verbose
 *
 * Exit codes: 0 all pass, 1 a failure, 2 bad invocation.
 *
 * Zero dependencies. Node 18 or newer.
 */

import { readdirSync, readFileSync, statSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ColorError, contrastRatio, evaluate, parseColor, textThreshold, toHex } from '../lib/contrast.js';
import { detectPack, rules as rulesDoc, specs as specsDoc, tokens as tokensDoc } from '../lib/data.js';
import { readReference } from '../lib/repo.js';
import { scanPath } from '../lib/slop.js';
import { VERSION } from '../lib/index.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('--verbose');

let passed = 0;
const failures = [];

function check(name, fn) {
  try {
    const detail = fn();
    passed += 1;
    process.stdout.write(`  ok    ${name}${VERBOSE && detail ? `  (${detail})` : ''}\n`);
  } catch (error) {
    failures.push({ name, message: error.message });
    process.stdout.write(`  FAIL  ${name}\n          ${error.message}\n`);
  }
}

function eq(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, got ${actual}`);
  return String(actual);
}

function eqRatio(actual, expected, label, tolerance = 0.005) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
  return String(actual);
}

const T = tokensDoc();
const R = rulesDoc();
const S = specsDoc();

// ---------------------------------------------------------------------------
// 1. Contrast: the WCAG reference values. These are not ours to tune.
// ---------------------------------------------------------------------------

process.stdout.write('\ncontrast\n');

check('#999999 on #ffffff is 2.85:1 and fails body text', () => {
  const r = evaluate('#999999', '#ffffff', { sizePt: 17 }, T);
  eqRatio(r.ratio, 2.85, 'ratio');
  eq(r.pass, false, 'pass');
  eq(r.required, 4.5, 'required');
  return `${r.ratio}:1 vs ${r.required}:1`;
});

check('#595959 on #ffffff is 7.0:1 and passes', () => {
  const r = evaluate('#595959', '#ffffff', { sizePt: 17 }, T);
  eqRatio(r.ratio, 7.0, 'ratio');
  eq(r.pass, true, 'pass');
  return `${r.ratio}:1`;
});

check('#767676 on #ffffff is 4.54:1: the AA floor for grey', () => {
  const r = evaluate('#767676', '#ffffff', { sizePt: 16 }, T);
  eqRatio(r.ratio, 4.54, 'ratio');
  eq(r.pass, true, 'pass');
  return `${r.ratio}:1`;
});

check('#6b7280 on #f3f4f6 is 4.39:1: the failure people miss', () => {
  const r = evaluate('#6b7280', '#f3f4f6', { sizePt: 14 }, T);
  eqRatio(r.ratio, 4.39, 'ratio');
  eq(r.pass, false, 'pass');
  return `${r.ratio}:1, short by ${Math.abs(r.margin)}`;
});

check('black on white is the 21:1 maximum', () => {
  eqRatio(contrastRatio(parseColor('#000000'), parseColor('#ffffff')), 21, 'ratio', 0.01);
  return '21:1';
});

check('a colour against itself is 1:1', () => {
  eqRatio(contrastRatio(parseColor('#3b82f6'), parseColor('#3b82f6')), 1, 'ratio', 0.001);
  return '1:1';
});

check('shorthand #999 expands to #999999', () => {
  eq(toHex(parseColor('#999')), '#999999', 'hex');
  eq(parseColor('#999').source, '#999', 'source keeps the caller spelling');
  return '#999999';
});

check('rgb() and named colours parse', () => {
  eq(toHex(parseColor('rgb(153, 153, 153)')), '#999999', 'rgb');
  eq(toHex(parseColor('white')), '#ffffff', 'named');
  return 'rgb + named';
});

check('fractional numeric RGB keeps exact rendered evidence instead of invalid hex', () => {
  const fg = 'rgb(153.5 153.5 153.5)';
  const bg = 'rgb(255 254.25 254.5)';
  const result = evaluate(fg, bg, {}, T);
  eq(result.foregroundRendered, fg, 'foreground evidence');
  eq(result.backgroundRendered, bg, 'background evidence');
  eq(toHex(parseColor(fg)), '#9a9a9a', 'explicit 8-bit conversion');
  eqRatio(result.ratioExact, contrastRatio(parseColor(fg), parseColor(bg)), 'round-trip ratio', 0.0001);
  eq(result.pass, false, 'pass');
  return `${result.foregroundRendered} on ${result.backgroundRendered}`;
});

check('fractional RGB fails normally in both real contrast CLI formats', () => {
  const fg = 'rgb(153.5 153.5 153.5)';
  const commands = [['loupe.mjs', 'contrast'], ['contrast.mjs']];
  let expected;
  for (const [script, ...args] of commands) {
    const run = (extra) => spawnSync(process.execPath, [join(ROOT, 'scripts', script),
      ...args, fg, '#fff', ...extra], { encoding: 'utf8' });
    const plain = run([]);
    eq(plain.status, 1, `${script} finding status`);
    if (!plain.stdout.includes('FAIL') || !plain.stdout.includes('darken the text')) throw new Error(plain.stdout + plain.stderr);
    if (/ColorError|at suggest/.test(plain.stderr)) throw new Error(plain.stderr);
    const json = run(['--json']);
    eq(json.status, 1, `${script} JSON status`);
    const result = JSON.parse(json.stdout);
    eq(result.foregroundRendered, fg, 'valid rendered CSS');
    eq(result.ratioExact, 2.8314, 'ratio unchanged');
    if (expected) eq(JSON.stringify(result), JSON.stringify(expected), 'same engine result');
    expected = result;
  }
  return 'both CLI formats, exact ratio 2.8314:1';
});

check('an unparseable colour raises ColorError, not a wrong number', () => {
  let threw = false;
  try {
    parseColor('notacolor');
  } catch (error) {
    threw = error instanceof ColorError;
  }
  eq(threw, true, 'ColorError thrown');
  return 'ColorError';
});

// Exercise the real entry points: contrast and review must agree on pairs,
// and all malformed files must fail instead of producing a clean report.
const PAIR_COMMANDS = [
  ['loupe contrast', 'loupe.mjs', ['contrast']],
  ['standalone contrast', 'contrast.mjs', []],
  ['loupe review', 'loupe.mjs', ['review', '--pack', 'web']],
];

function withPairFile(contents, fn) {
  const directory = mkdtempSync(join(tmpdir(), 'loupe-pairs-'));
  const file = join(directory, 'pairs.txt');
  try {
    if (contents !== null) writeFileSync(file, contents);
    const run = (entry, extra = []) => {
      const [label, script, args] = entry;
      const proc = spawnSync(process.execPath, [join(ROOT, 'scripts', script),
        ...args, '--pairs', file, '--json', ...extra], { encoding: 'utf8' });
      if (proc.error) throw proc.error;
      if (proc.signal) throw new Error(`${label} terminated by ${proc.signal}`);
      return { ...proc, label };
    };
    return fn(run, file);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

check('all pair CLIs recognize ui before or after size and weight', () => withPairFile(
  '#868c96 #ffffff ui\n#868c96 #ffffff ui 11 regular\n#868c96 #ffffff 11 regular ui\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 0, r.label);
      const json = JSON.parse(r.stdout);
      if (entry[0] === 'loupe review') {
        eq(json.findings.length, 0, 'review findings');
        eq(json.measured.contrast, '3 pair(s)', 'review measurements');
      } else {
        eq(json.results.length, 3, 'results');
        for (const row of json.results) {
          eq(row.required, 3, 'required');
          eq(row.pass, true, 'pass');
        }
      }
    }
    return '3 actual CLI entry points agree';
  },
));

check('pair CLI accepts whitespace inside rgb() and reports review line evidence', () => withPairFile(
  '# explanatory comment\r\n\r\nrgb(153, 153, 153) #ffffff 17 regular # note\r\n',
  (run, file) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 1, r.label);
      const json = JSON.parse(r.stdout);
      if (entry[0] === 'loupe review') {
        eq(json.findings.length, 1, 'findings');
        eq(json.findings[0].where, `${file}:3`, 'file and line');
      } else {
        eq(json.ratio, 2.85, 'ratio');
        eq(json.required, 4.5, 'required');
      }
    }
  },
));

check('fractional RGB pair file stays valid across contrast and review', () => withPairFile(
  'rgb(153.5 153.5 153.5) #fff 17 regular\n',
  (run, file) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 1, r.label);
      const json = JSON.parse(r.stdout);
      if (entry[0] === 'loupe review') {
        eq(json.findings.length, 1, 'review findings');
        eq(json.findings[0].where, `${file}:1`, 'review evidence line');
        if (!json.findings[0].what.includes('2.83:1')) throw new Error(json.findings[0].what);
      } else {
        eq(json.foregroundRendered, 'rgb(153.5 153.5 153.5)', 'rendered foreground');
        eq(json.ratioExact, 2.8314, 'same ratio');
      }
    }
    return '3 actual batch/review CLIs';
  },
));

check('invalid numeric RGB syntax cannot yield a passing measurement', () => {
  for (const color of ['rgb(0 0 0 / 1 999)', 'rgb(0, ,0,0)', 'rgb(0 0 0 1)',
    'rgb(0,0,0 / .5)', 'rgb(0x0 0 0)', 'rgb(0 0 0 /)', 'rgb(0,0,0,)']) {
    for (const [script, ...args] of [['loupe.mjs', 'contrast'], ['contrast.mjs']]) {
      const r = spawnSync(process.execPath, [join(ROOT, 'scripts', script), ...args, color, '#fff', '--json'], { encoding: 'utf8' });
      eq(r.status, 2, `${script}: ${color}`);
      eq(r.stdout, '', 'no measurement');
      if (!r.stderr.includes('bad rgb()')) throw new Error(r.stderr);
    }
  }
  for (const color of ['rgb(153.5 153.5 153.5)', 'rgb(0 0 0 / .5)', 'rgba(0,0,0,0.5)', 'rgb(0, 0, 0, .5)', 'rgb(0e0 +0 0)']) {
    const result = evaluate(color, '#fff', {}, T);
    eq(Number.isFinite(result.ratio), true, `valid ${color}`);
  }
  return 'invalid syntax rejected, valid decimal/alpha forms retained';
});

check('malformed RGB aborts every batch CLI with line evidence', () => withPairFile(
  '#000 #fff\nrgb(0 0 0 / 1 999) #fff\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      eq(r.stdout, '', 'no false measurement');
      if (!r.stderr.includes('pair line 2: bad rgb()')) throw new Error(r.stderr);
    }
  },
));

check('Apple guidance and WCAG web text thresholds are visibly distinct', () => {
  const fg = '#868c96', bg = '#fff';
  const apple = evaluate(fg, bg, {sizePt: 12, weight: 'bold'}, T);
  eq(apple.required, 3, 'Apple unchanged');
  eq(apple.pass, true, 'Apple pass');
  eq(apple.provenance, 'apple-hig', 'Apple provenance only');
  const web = evaluate(fg, bg, {sizePt: 12, weight: 'bold', pack: 'web'}, T);
  eq(web.required, 4.5, 'WCAG small bold');
  eq(web.pass, false, 'WCAG fail');
  eq(web.provenance, 'wcag', 'WCAG provenance');
  eq(web.ratioExact, apple.ratioExact, 'same measured contrast');
  eq(evaluate(fg, bg, {sizePt: 14, weight: 'bold', pack: 'web'}, T).required, 3, 'WCAG large bold');
  eq(evaluate(fg, bg, {sizePt: 14, weight: 'semibold', pack: 'web'}, T).required, 4.5, 'semibold conservatively not bold');
  eq(evaluate(fg, bg, {weight: 'bold', pack: 'web'}, T).required, 4.5, 'WCAG unknown size');
  eq(evaluate(fg, bg, {sizePt: 18, pack: 'web'}, T).required, 3, 'WCAG large regular');
  const run = (pack) => spawnSync(process.execPath, [join(ROOT, 'scripts', 'loupe.mjs'), 'contrast', fg, bg,
    '--size', '12', '--weight', 'bold', '--pack', pack, '--json'], { encoding: 'utf8' });
  eq(run('apple').status, 0, 'actual Apple CLI status');
  eq(run('web').status, 1, 'actual web CLI status');
  return 'same ratio, policy-specific threshold and provenance';
});

check('web review flags small bold and Apple review retains its guidance', () => withPairFile(
  '#868c96 #fff 12 bold\n',
  (run) => {
    const web = run(PAIR_COMMANDS[2]);
    eq(web.status, 1, 'web review fail');
    const finding = JSON.parse(web.stdout).findings[0];
    eq(finding.provenance, 'wcag', 'finding provenance');
    if (!finding.cite.includes('SC 1.4.3')) throw new Error(finding.cite);
    const apple = run(PAIR_COMMANDS[2], ['--pack', 'apple']);
    eq(apple.status, 0, 'Apple review pass');
    eq(JSON.parse(apple.stdout).findings.length, 0, 'Apple finding count');
    const inferred = run(['detected web review', 'loupe.mjs', ['review', '--name', 'web landing']]);
    eq(inferred.status, 1, 'detected web review fail');
    return 'explicit and detected review packs';
  },
));

check('one invalid row aborts the whole batch with its line number', () => withPairFile(
  '# comment\n#000 #fff\nbadcolor #fff\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      eq(r.stdout, '', 'no misleading successful report');
      if (!r.stderr.includes('pair line 3:')) throw new Error(r.stderr);
    }
  },
));

check('malformed leading hex and missing background cannot disappear as comments', () => {
  for (const contents of ['#zzzzzz #fff\n', '#000\n']) withPairFile(contents, (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      if (!r.stderr.includes('pair line 1:')) throw new Error(r.stderr);
    }
  });
});

check('a comment-only pair file is not a successful zero-pair review', () => withPairFile(
  '# no colors here\n\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      if (!r.stderr.includes('no color pairs')) throw new Error(r.stderr);
    }
  },
));

check('ambiguous pair modifiers are rejected', () => withPairFile(
  '#868c96 #ffffff ui 17 18\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      if (!r.stderr.includes('duplicate size')) throw new Error(r.stderr);
    }
  },
));

check('batch weights must match an accepted name exactly', () => {
  for (const token of ['notbold', 'NaN', 'Infinity', 'semiboldd', 'weight']) withPairFile(
    `#868c96 #fff ${token}\n`,
    (run) => {
      for (const entry of PAIR_COMMANDS) {
        const r = run(entry);
        eq(r.status, 2, r.label);
        eq(r.stdout, '', 'no false pass');
        if (!r.stderr.includes(`pair line 1: unknown weight "${token}"`)) throw new Error(r.stderr);
      }
    },
  );
});

check('batch accepts supported weight names case-insensitively and in either order', () => withPairFile(
  ['#868c96 #fff 11 regular', '#868c96 #fff NORMAL 11', '#868c96 #fff 11 medium',
    '#868c96 #fff SemiBold 11', '#868c96 #fff 11 bold', '#868c96 #fff HEAVY 11',
    '#868c96 #fff 11 black'].join('\n'),
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 1, r.label);
      const json = JSON.parse(r.stdout);
      if (entry[0] === 'loupe review') {
        eq(json.measured.contrast, '7 pair(s)', 'measurement count');
        eq(json.findings.length, 7, 'WCAG does not grant large-text threshold to 11 pt bold');
      } else {
        eq(json.results.length, 7, 'results count');
        eq(json.results.slice(0, 3).every(row => row.required === 4.5 && !row.pass), true, 'regular weights');
        eq(json.results.slice(3).every(row => row.required === 3 && row.pass), true, 'bold weights');
      }
    }
  },
));

check('batch default flags reject unknown weight and invalid size', () => withPairFile(
  '#000 #fff\n',
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      for (const extra of [['--weight', 'notbold'], ['--size', 'NaN'], ['--size', '-1']]) {
        const r = run(entry, extra);
        eq(r.status, 2, r.label);
        eq(r.stdout, '', 'no false pass');
        if (!r.stderr.includes(extra[0] === '--weight' ? 'unknown weight' : 'bad --size')) throw new Error(r.stderr);
      }
    }
  },
));

check('a missing pairs file exits with the documented bad-input status', () => withPairFile(
  null,
  (run) => {
    for (const entry of PAIR_COMMANDS) {
      const r = run(entry);
      eq(r.status, 2, r.label);
      if (!r.stderr.includes('cannot read pairs file')) throw new Error(r.stderr);
    }
  },
));

// ---------------------------------------------------------------------------
// 2. Threshold selection. The size decides which ratio applies.
// ---------------------------------------------------------------------------

process.stdout.write('\nthresholds\n');

check('17 pt is body text: 4.5:1', () => {
  eq(textThreshold({ sizePt: 17 }, T).ratio, 4.5, 'ratio');
  return '4.5:1';
});

check('18 pt is large text: 3:1', () => {
  eq(textThreshold({ sizePt: 18 }, T).ratio, 3, 'ratio');
  return '3:1';
});

check('bold takes 3:1 at any size', () => {
  eq(textThreshold({ sizePt: 11, weight: 'bold' }, T).ratio, 3, 'ratio');
  return '3:1';
});

check('a non-text element takes 3:1 regardless of size', () => {
  const r = evaluate('#d1d5db', '#ffffff', { ui: true, sizePt: 0 }, T);
  eq(r.required, 3, 'required');
  eq(r.pass, false, 'pass');
  eq(r.provenance, 'wcag', 'provenance');
  return `1.47:1 vs 3:1, provenance ${r.provenance}`;
});

check('a non-text element that clears 3:1 passes', () => {
  const r = evaluate('#868c96', '#ffffff', { ui: true }, T);
  eq(r.required, 3, 'required');
  eq(r.pass, true, 'pass');
  return `${r.ratio}:1`;
});

check('a translucent foreground is composited and the assumption is reported', () => {
  const r = evaluate('rgba(0,0,0,0.5)', '#ffffff', { sizePt: 16 }, T);
  eq(r.assumptions.length > 0, true, 'assumption recorded');
  return r.assumptions[0];
});

// ---------------------------------------------------------------------------
// 3. Scanner: the committed fixture, pinned.
// ---------------------------------------------------------------------------

process.stdout.write('\nscanner\n');

const BEFORE = join(ROOT, 'evals', 'fixture', 'before');

check('the fixture is present', () => {
  eq(existsSync(BEFORE), true, 'fixture path');
  return 'evals/fixture/before';
});

if (existsSync(BEFORE)) {
  const result = scanPath(BEFORE, { rulesDoc: R, minWeight: 1, maxHitsPerRule: 50 });
  const byRule = Object.fromEntries(result.groups.map((g) => [g.ruleId, g.count]));

  check('the fixture hits exactly 16 findings across 10 rules', () => {
    eq(result.totalHits, 16, 'total hits');
    eq(result.groups.length, 10, 'distinct rules');
    return `${result.totalHits} hits, ${result.groups.length} rules`;
  });

  check('every expected rule fires', () => {
    const expected = [
      'placeholder-as-label', 'focus-ring-removed', 'reduced-motion-missing',
      'hero-gradient', 'palette-acid-accent', 'gradient-text',
      'emoji-as-icon', 'fixed-width-layout', 'transition-all', 'shadow-border-radius',
    ];
    const missing = expected.filter((id) => !(id in byRule));
    if (missing.length) throw new Error(`rules that stopped matching: ${missing.join(', ')}`);
    return `${expected.length} rules`;
  });

  check('rule weights are distributed as the data declares', () => {
    // byWeight counts rule groups per weight; a hit count is a different question.
    eq(result.byWeight[3], 3, 'rules at weight 3');
    eq(result.byWeight[2], 5, 'rules at weight 2');
    eq(result.byWeight[1], 2, 'rules at weight 1');
    const hitsAt = (w) => result.groups.filter((g) => g.weight === w).reduce((n, g) => n + g.count, 0);
    eq(hitsAt(3), 5, 'hits at weight 3');
    eq(hitsAt(2), 9, 'hits at weight 2');
    eq(hitsAt(1), 2, 'hits at weight 1');
    return `3 rules/${hitsAt(3)} hits, 5 rules/${hitsAt(2)} hits, 2 rules/${hitsAt(1)} hits`;
  });

  check('every hit carries a file and a line', () => {
    for (const group of result.groups) {
      for (const hit of group.hits) {
        if (!hit.file || !Number.isFinite(hit.line) || hit.line < 1) {
          throw new Error(`${group.ruleId} produced a hit without path:line`);
        }
      }
    }
    return 'all located';
  });

  check('minWeight filters without changing what matched', () => {
    const strong = scanPath(BEFORE, { rulesDoc: R, minWeight: 3, maxHitsPerRule: 50 });
    if (strong.totalHits >= result.totalHits) {
      throw new Error('min-weight 3 returned at least as much as min-weight 1');
    }
    for (const group of strong.groups) {
      if (group.weight < 3) throw new Error(`${group.ruleId} (weight ${group.weight}) leaked through min-weight 3`);
    }
    return `${strong.totalHits} strong hits`;
  });

  check('a family filter returns only that family', () => {
    const craft = scanPath(BEFORE, { rulesDoc: R, minWeight: 1, maxHitsPerRule: 50, ruleIds: R.rules.filter((r) => r.family === 'craft').map((r) => r.id) });
    for (const group of craft.groups) {
      if (group.family !== 'craft') throw new Error(`${group.ruleId} is ${group.family}, not craft`);
    }
    return `${craft.totalHits} craft hits`;
  });

  check('scanning a path that does not exist returns nothing, not a crash', () => {
    const none = scanPath(join(ROOT, 'no-such-directory-anywhere'), { rulesDoc: R, minWeight: 1 });
    eq(none.totalHits, 0, 'hits');
    eq(none.scanned.exists, false, 'exists');
    return 'empty result, exists:false';
  });
}

check('minified and generated sources are skipped', () => {
  const dir = join(ROOT, 'lib');
  if (!existsSync(dir)) throw new Error('lib/ is missing');
  const r = scanPath(dir, { rulesDoc: R, minWeight: 1, maxHitsPerRule: 50 });
  if (r.totalHits > 0) throw new Error(`the engine's own source produced ${r.totalHits} hits`);
  return '0 hits in our own lib/';
});

// ---------------------------------------------------------------------------
// 4. Pack detection: the routing claim, tested.
// ---------------------------------------------------------------------------

process.stdout.write('\npack detection\n');

const CASES = [
  ['My SwiftUI settings screen looks wrong in dark mode', 'apple'],
  ['Jetpack Compose screen with a NavigationBar', 'material'],
  ['WinUI 3 page using Mica and High contrast', 'fluent'],
  ['A Tailwind landing page in React', 'web'],
  ['Flutter app following Material guidelines', 'material'],
];

for (const [request, expected] of CASES) {
  check(`"${request.slice(0, 44)}" routes to ${expected}`, () => {
    const d = detectPack(request);
    if (!d.pack) throw new Error('no pack detected');
    eq(d.pack.id, expected, 'pack');
    return d.pack.id;
  });
}

check('an explicit pack overrides detection', () => {
  const d = detectPack('a SwiftUI screen', 'web');
  eq(d.pack.id, 'web', 'pack');
  return 'explicit wins';
});

check('a request with no platform signal returns no pack rather than guessing', () => {
  const d = detectPack('please clean up this screen');
  eq(d.pack, null, 'pack');
  return 'null, not a guess';
});

// ---------------------------------------------------------------------------
// 5. Data integrity: the invariants the validator also guards.
// ---------------------------------------------------------------------------

process.stdout.write('\ndata\n');

check('all 19 rules have a family, a weight, and a matcher', () => {
  eq(R.rules.length, 19, 'rule count');
  for (const rule of R.rules) {
    if (!R.families[rule.family]) throw new Error(`${rule.id} has unknown family ${rule.family}`);
    if (![1, 2, 3].includes(rule.weight)) throw new Error(`${rule.id} has weight ${rule.weight}`);
    if (!rule.match && !rule.compound) throw new Error(`${rule.id} has no matcher`);
  }
  return '19 rules';
});

check('every rule regex compiles with the flags the engine uses', () => {
  for (const rule of R.rules) {
    const sources = [
      ...(rule.match || []).map((m) => m.re),
      ...(rule.gate ? [rule.gate] : []),
      ...(rule.compound ? rule.compound.all : []),
    ];
    for (const source of sources) {
      try {
        new RegExp(source, /\\u\{/.test(source) ? 'iu' : 'i');
      } catch (error) {
        throw new Error(`${rule.id}: ${error.message}`);
      }
    }
  }
  return 'all compile';
});

check('the four spec packs each have an authority and a reference file', () => {
  eq(S.packs.length, 4, 'pack count');
  for (const pack of S.packs) {
    if (!pack.authority) throw new Error(`${pack.id} has no authority line`);
    if (!existsSync(join(ROOT, pack.reference))) throw new Error(`${pack.id} points at missing ${pack.reference}`);
  }
  return S.packs.map((p) => p.id).join(', ');
});

check('the type scales contain the verified Dynamic Type steps', () => {
  const scale = T.typeScales.iosDynamicTypeSteps;
  if (!scale || !scale.steps) throw new Error('iosDynamicTypeSteps.steps is missing');
  if (!scale.accessibilitySteps) throw new Error('accessibilitySteps is missing');
  // Standard body size, then AX1-AX5 checked against Apple's published table.
  if (scale.steps.large !== 17) throw new Error(`standard body is ${scale.steps.large} pt, expected 17`);
  const ax = scale.accessibilitySteps;
  for (const [step, size] of [['AX1', 28], ['AX2', 33], ['AX3', 40], ['AX4', 47], ['AX5', 53]]) {
    if (ax[step] !== size) throw new Error(`${step} is ${ax[step]} pt, expected ${size}`);
  }
  return '17 pt standard, AX1-AX5 = 28/33/40/47/53';
});

check('the unpublished list is not empty: it is a feature, not a footnote', () => {
  const list = T.unpublished?.apple || [];
  if (list.length < 5) throw new Error(`only ${list.length} unpublished items recorded`);
  return `${list.length} items Apple does not publish`;
});

// ---------------------------------------------------------------------------
// 6. Corpus: every reference resolves, and a miss is honest.
// ---------------------------------------------------------------------------

process.stdout.write('\ncorpus\n');

check('reference pages resolve from a slug', () => {
  const r = readReference('buttons');
  eq(r.ok, true, 'ok');
  if (r.chars < 1000) throw new Error('buttons.md looks truncated');
  return `${r.path}, ${r.chars} chars`;
});

check('every slug form the documentation promises resolves', () => {
  const forms = ['buttons', 'hig/buttons', 'specs/fluent', 'specs/material-3', 'design-tokens', 'slop-patterns', 'liquid-glass'];
  const failed = forms.filter((f) => !readReference(f).ok);
  if (failed.length) throw new Error(`unresolved: ${failed.join(', ')}`);
  return `${forms.length} forms`;
});

check('a missing page returns ok:false with a hint, not an exception', () => {
  const r = readReference('no-such-page-anywhere');
  eq(r.ok, false, 'ok');
  if (!r.hint) throw new Error('no hint offered for a miss');
  return 'honest miss';
});

check('every HIG page is reachable from the routing index', () => {
  const dir = join(ROOT, 'references', 'hig');
  const routing = readFileSync(join(ROOT, 'references', 'routing-index.md'), 'utf8');
  const pages = readdirSync(dir).filter((f) => f.endsWith('.md'));
  const orphans = pages.filter((p) => !routing.includes(p.replace(/\.md$/, '')));
  if (orphans.length) throw new Error(`${orphans.length} orphan page(s): ${orphans.slice(0, 5).join(', ')}`);
  return `${pages.length}/${pages.length} routed`;
});

check('no pulled page leaked a doc:// scheme', () => {
  const dir = join(ROOT, 'references', 'hig');
  const leaks = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => readFileSync(join(dir, f), 'utf8').includes('doc://'));
  if (leaks.length) throw new Error(`${leaks.length} page(s) contain doc://`);
  return 'clean';
});

// ---------------------------------------------------------------------------
// 7. The DSH plugin contract: the five tools this repository ships.
// ---------------------------------------------------------------------------

process.stdout.write('\ndsh plugin\n');

const EXPECTED_TOOLS = ['loupe_spec', 'loupe_contrast', 'loupe_scan', 'loupe_doc', 'loupe_about'];

check('the plugin registers exactly its five tools and one prompt section', async () => {
  // Static assertion: the module is checked structurally so this test needs no host.
  const source = readFileSync(join(ROOT, 'dsh', 'index.js'), 'utf8');
  for (const name of EXPECTED_TOOLS) {
    if (!source.includes(`name: '${name}'`)) throw new Error(`${name} is not registered`);
  }
  if (!/export const inject = \[[^\]]*'tools'/.test(source)) throw new Error("inject does not include 'tools'");
  if (!/export const inject = \[[^\]]*'systemPrompt'/.test(source)) {
    throw new Error("inject does not include 'systemPrompt': activation fails without it");
  }
  return `${EXPECTED_TOOLS.length} tools + prompt section`;
});

// Execute the real registered DSH tool against a synthetic minimal host.
const { apply: applyLoupe } = await import('../dsh/index.js');
const registeredTools = new Map();
applyLoupe({
  effect(fn) { return fn(); },
  tools: { register(tool) { registeredTools.set(tool.name, tool); return () => {}; } },
  systemPrompt: { section() { return () => {}; } },
});
const contrastTool = registeredTools.get('loupe_contrast');
const pluginApple = await contrastTool.execute({pairs:[{foreground:'#868c96', background:'#fff', sizePt:12, weight:'bold'}]});
const pluginWeb = await contrastTool.execute({pack:'web', pairs:[{foreground:'#868c96', background:'#fff', sizePt:12, weight:'bold'}]});
const pluginInvalid = await contrastTool.execute({palette:['rgb(0, ,0,0)', '#000', '#fff']});
check('actual DSH tool distinguishes text policies and never hides invalid palette pairs', () => {
  eq(pluginApple.results[0].pass, true, 'default Apple plugin pass');
  eq(pluginApple.results[0].provenance, 'apple-hig', 'Apple provenance');
  eq(pluginWeb.results[0].pass, false, 'web plugin fail');
  eq(pluginWeb.results[0].provenance, 'wcag', 'web provenance');
  eq(pluginInvalid.results.length, 6, 'all ordered pairs accounted for');
  eq(pluginInvalid.failing, 4, 'four invalid pairs');
  eq(pluginInvalid.results.filter(r => r.error && r.ratio === null).length, 4, 'invalid pairs unmeasured');
  if (pluginInvalid.verdict.startsWith('All ')) throw new Error(pluginInvalid.verdict);
  return 'mock host, real registered tool';
});

check('the bundle manifest promises only files that exist', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'dsh', 'package.json'), 'utf8'));
  const patch = manifest.dsh?.bundle?.patch;
  if (!patch) throw new Error('dsh.bundle.patch is missing');
  if (!existsSync(join(ROOT, 'dsh', patch))) throw new Error(`patch ${patch} is missing`);
  const iconExport = manifest.exports?.['./icon'];
  if (!iconExport) throw new Error('exports["./icon"] is missing');
  if (!existsSync(join(ROOT, 'dsh', iconExport.replace(/^\.\//, '')))) throw new Error('icon file is missing');
  return `${patch} + icon`;
});

check('both locales carry a title, a description, and a real detail file', () => {
  for (const locale of ['en', 'zh']) {
    const path = join(ROOT, 'dsh', 'locale', `${locale}.json`);
    if (!existsSync(path)) throw new Error(`${locale}.json is missing`);
    const json = JSON.parse(readFileSync(path, 'utf8'));
    if (!json.meta?.title) throw new Error(`${locale} has no title`);
    if (!json.meta?.description) throw new Error(`${locale} has no description`);
    if (!existsSync(join(ROOT, 'dsh', json.meta.detail))) throw new Error(`${locale} detail file is missing`);
  }
  return 'en + zh';
});

check('the icon is self-contained SVG with no script or foreignObject', () => {
  const svg = readFileSync(join(ROOT, 'dsh', 'icon.svg'), 'utf8');
  if (!/^<svg[\s>]/m.test(svg.trim())) throw new Error('not an SVG');
  for (const banned of ['<script', '<foreignObject', '<image', '<style']) {
    if (svg.includes(banned)) throw new Error(`icon contains ${banned}`);
  }
  return `${svg.length} bytes`;
});

check('the plugin imports nothing outside the repository except node: builtins', () => {
  const source = readFileSync(join(ROOT, 'dsh', 'index.js'), 'utf8');
  for (const m of source.matchAll(/from '([^']+)'/g)) {
    const spec = m[1];
    if (!spec.startsWith('.') && !spec.startsWith('node:')) {
      throw new Error(`bare import "${spec}" will not resolve in the profile`);
    }
  }
  return 'all relative or node:';
});

// ---------------------------------------------------------------------------
// 8. Version
// ---------------------------------------------------------------------------

process.stdout.write('\nmeta\n');

check('the library reports a version', () => {
  if (!/^\d+\.\d+\.\d+$/.test(VERSION)) throw new Error(`VERSION is "${VERSION}"`);
  return VERSION;
});

check('the evals file parses and every eval has assertions', () => {
  const json = JSON.parse(readFileSync(join(ROOT, 'evals', 'evals.json'), 'utf8'));
  if (!Array.isArray(json.evals) || json.evals.length === 0) throw new Error('no evals');
  for (const item of json.evals) {
    if (!item.id) throw new Error('an eval has no id');
    if (!Array.isArray(item.must) || item.must.length === 0) throw new Error(`${item.id} has no "must"`);
  }
  return `${json.evals.length} evals`;
});

// ---------------------------------------------------------------------------

process.stdout.write(`\n${passed} passed, ${failures.length} failed\n`);
if (failures.length) {
  process.stdout.write('\nfailures:\n');
  for (const f of failures) process.stdout.write(`  - ${f.name}\n      ${f.message}\n`);
}
process.exit(failures.length ? 1 : 0);
