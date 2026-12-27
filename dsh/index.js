/**
 * dsh/index.js - the DSH-native face of Loupe.
 *
 * Five tools over one shared engine. The engine lives in ../lib, so a number this plugin
 * returns is the same number `node scripts/contrast.mjs` prints: there is exactly one
 * implementation of the contrast math and one definition of the lint rules.
 *
 * Design notes that matter for behaviour:
 *   - Tools are cheap and bounded. `loupe_doc` returns one page, never the corpus.
 *   - `loupe_spec` answers "which spec is binding", which is the decision that changes
 *     every downstream finding, so it is a first-class tool and not a prompt hint.
 *   - Nothing here mutates the workspace. Scanning and reading are read-only.
 */

import { resolve as resolvePath } from 'node:path';
import { existsSync, statSync } from 'node:fs';

import { ColorError, evaluate } from '../lib/contrast.js';
import { detectPack, pack as findPack, rules as rulesDoc, specs as specsDoc, tokens as tokensDoc } from '../lib/data.js';
import { createReview, addFinding, findingFromContrast, findingFromSlop, toJson, toText } from '../lib/report.js';
import { listReferences, planLoad, principles, readReference, resolveReference } from '../lib/repo.js';
import { scanPath } from '../lib/slop.js';

export const name = 'loupe';

/**
 * Declare every service this plugin reads so activation order is explicit and Cordis can
 * reject the row at load time rather than throwing mid-apply. `tools` registers the five
 * tool definitions; `systemPrompt` carries the one paragraph that tells the agent to call
 * loupe_spec first.
 */
export const inject = ['tools', 'systemPrompt'];

/** Helper: build the JSON-schema fragment Loupe uses for every tool result. */
const stringArray = (description) => ({ type: 'array', items: { type: 'string' }, description });

/** Resolve a user-supplied path against the session working directory. */
function targetPath(raw) {
  if (!raw) return null;
  const p = resolvePath(String(raw));
  if (!existsSync(p)) return null;
  try {
    statSync(p);
  } catch {
    return null;
  }
  return p;
}

function specLabel(detected) {
  if (!detected.pack) return 'not determined';
  const pack = detected.pack;
  const suffix = detected.reason === 'detected' && detected.matched.length
    ? ` (matched: ${detected.matched.slice(0, 4).join(', ')})`
    : '';
  return `${pack.title}${suffix}`;
}

export function apply(ctx) {
  const T = tokensDoc();
  const R = rulesDoc();
  const S = specsDoc();

  // -------------------------------------------------------------------------
  // loupe_spec - which spec is binding
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.tools.register({
    name: 'loupe_spec',
    description:
      'Decide which design spec is binding for a build, and return its load set. Call this first for any '
      + 'review: a finding that is correct on iOS and wrong on Android depends on the answer. Detects the '
      + 'pack from the request text, or honours an explicit pack id. Returns the Tier 1 files, the pack\'s '
      + 'Tier 2 rows, the typical and hard file budget, and the cross-platform collisions that matter.',
    parameters: {
      type: 'object',
      properties: {
        request: { type: 'string', description: 'The user request or a description of the build, used to detect the platform.' },
        pack: { type: 'string', enum: ['apple', 'material', 'fluent', 'web'], description: 'Force a pack instead of detecting it. Use when the user names their platform explicitly.' },
        screen: stringArray('Things on screen, such as "tab-bars", "sheets", "charts". Each is resolved to a real page.'),
      },
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          spec: { type: 'string' },
          matched: stringArray('Signals that decided the pack.'),
          authority: { type: 'string' },
          plan: {
            type: 'object',
            properties: {
              files: stringArray('Files to load before writing a finding.'),
              count: { type: 'number' },
              overBudget: { type: 'boolean' },
              note: { type: 'string' },
            },
          },
          alsoMatched: stringArray('Other packs whose signals also appeared; a cross-platform build needs both.'),
          collisions: stringArray('The platform collisions to watch for.'),
          principles: {
            type: 'array',
            items: { type: 'object', properties: { name: { type: 'string' }, line: { type: 'string' }, ask: { type: 'string' } } },
            description: 'Apple\'s eight principles, verbatim, for use as the first filter.',
          },
        },
      },
      render(_args, value) {
        const v = /** @type {any} */ (value);
        const lines = [`Binding spec: ${v.spec}`, `Authority: ${v.authority}`, '', 'Load set:'];
        for (const f of v.plan.files) lines.push(`  ${f}`);
        if (v.plan.note) lines.push('', v.plan.note);
        if (v.alsoMatched.length) lines.push('', `Also matched: ${v.alsoMatched.join(', ')} - a cross-platform build needs both packs.`);
        if (v.collisions.length) {
          lines.push('', 'Collisions to watch:');
          for (const c of v.collisions) lines.push(`  - ${c}`);
        }
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    async execute(args) {
      const input = /** @type {any} */ (args || {});
      const detected = detectPack(input.request || '', input.pack);
      if (!detected.pack) {
        const packs = S.packs.map((p) => `${p.id} (${p.title})`).join(', ');
        return {
          spec: 'not determined',
          matched: [],
          authority: 'Ask which platform and framework the build targets, or pass pack explicitly.',
          plan: { files: planLoad({}).files, count: planLoad({}).count, overBudget: false, note: `No platform signal found. Available packs: ${packs}.` },
          alsoMatched: [],
          collisions: [],
          principles: principles(),
        };
      }
      const plan = planLoad({ packId: detected.pack.id, screen: input.screen || [] });
      const alsoMatched = (detected.alsoMatched || []).filter((id) => id !== detected.pack.id);
      const collisions = S.combinations
        .filter((c) => c.packs.includes(detected.pack.id) || alsoMatched.some((a) => c.packs.includes(a)))
        .filter((c) => c.packs.length > 1 && (c.packs.includes(detected.pack.id) && (alsoMatched.length ? alsoMatched.some((a) => c.packs.includes(a)) : false) || alsoMatched.some((a) => c.packs.includes(a))))
        .map((c) => `${c.when}: ${c.resolution}`);
      return {
        spec: specLabel(detected),
        matched: detected.matched,
        authority: detected.pack.authority,
        plan,
        alsoMatched,
        collisions,
        principles: principles(),
      };
    },
  }), 'loupe: spec router');

  // -------------------------------------------------------------------------
  // loupe_contrast - measure, never estimate
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.tools.register({
    name: 'loupe_contrast',
    description:
      'Compute contrast for colour pairs with Apple HIG text thresholds by default; select pack web for WCAG 2.2 SC 1.4.3. '
      + 'Apple uses 3:1 for bold at any size; WCAG large-scale roman text needs 18 pt or 14 pt bold. '
      + 'Non-text elements use the WCAG 3:1 threshold. Accepts a palette to check every pair at once.',
    parameters: {
      type: 'object',
      properties: {
        pairs: {
          type: 'array',
          description: 'Colour pairs to grade, in document order.',
          items: {
            type: 'object',
            properties: {
              foreground: { type: 'string', description: 'Text or icon colour: #rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), or a CSS name.' },
              background: { type: 'string', description: 'Backdrop colour.' },
              sizePt: { type: 'number', description: 'Type size in points. Omit when unknown; WCAG treats it as body text; Apple guidance still permits bold text.' },
              weight: { type: 'string', enum: ['regular', 'medium', 'semibold', 'bold'], description: 'The Apple default treats bold and semibold as 3:1; Apple’s table says bold. WCAG needs at least 14 pt bold or 18 pt.' },
              label: { type: 'string', description: 'Where this pair came from, such as "settings row secondary text".' },
            },
            required: ['foreground', 'background'],
            additionalProperties: false,
          },
        },
        pack: { type: 'string', enum: ['apple', 'web'], description: 'Apple HIG guidance (default), or WCAG 2.2 web baseline. Choose from the binding spec.' },
        palette: stringArray('Instead of pairs: a colour list to grade in every combination.'),
        ui: { type: 'boolean', description: 'Grade as a non-text element: control boundary, focus ring, meaningful icon. Uses the 3:1 non-text threshold.' },
      },
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          results: { type: 'array', items: { type: 'object' } },
          failing: { type: 'number' },
          passed: { type: 'number' },
          verdict: { type: 'string' },
        },
      },
      render(_args, value) {
        const v = /** @type {any} */ (value);
        const lines = [];
        for (const r of v.results) {
          if (r.error) {
            lines.push(`${r.foreground} on ${r.background} -> INVALID (${r.error})`);
            continue;
          }
          const ratio = Number.isInteger(r.ratio) ? `${r.ratio}.0` : `${r.ratio}`;
          lines.push(`${r.label ? `${r.label}: ` : ''}${r.foreground} on ${r.background}  ->  ${ratio}:1  ` +
            `${r.pass ? 'PASS' : 'FAIL'}  (needs ${r.required}:1; ${r.reason})`);
          if (!r.pass) lines.push(`    short by ${Math.abs(r.margin)} - darken the text or move the surface`);
          for (const a of r.assumptions || []) lines.push(`    note: ${a}`);
        }
        lines.push('', v.verdict);
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    async execute(args) {
      const input = /** @type {any} */ (args || {});
      const results = [];
      const opts = { ui: Boolean(input.ui), pack: input.pack };
      const invalid = (error, foreground, background, label = null) => ({
        error: error.message, foreground, background, label, pass: false,
        ratio: null, required: null, reason: 'unparseable colour', margin: null, assumptions: [],
      });

      const pairs = Array.isArray(input.pairs) ? input.pairs : [];
      for (const pair of pairs) {
        try {
          const r = evaluate(pair.foreground, pair.background, { ...opts, sizePt: pair.sizePt ?? null, weight: pair.weight ?? null }, T);
          results.push({ ...r, label: pair.label || null });
        } catch (error) {
          if (error instanceof ColorError) {
            results.push(invalid(error, pair.foreground, pair.background, pair.label || null));
          } else throw error;
        }
      }

      const palette = Array.isArray(input.palette) ? input.palette : [];
      if (palette.length > 1) {
        for (let i = 0; i < palette.length; i += 1) {
          for (let j = 0; j < palette.length; j += 1) {
            if (i === j) continue;
            try {
              results.push({ ...evaluate(palette[i], palette[j], opts, T), label: `${palette[i]} on ${palette[j]}` });
            } catch (error) {
              // A palette-only request still needs evidence for every ungradable pair.
              if (!(error instanceof ColorError)) throw error;
              results.push(invalid(error, palette[i], palette[j]));
            }
          }
        }
      }

      if (results.length === 0) {
        return { results, failing: 0, passed: 0, verdict: 'Nothing to grade: pass pairs or a palette with at least two colours.' };
      }

      const failing = results.filter((r) => !r.pass).length;
      const passed = results.length - failing;
      const invalidCount = results.filter((r) => r.error).length;
      const verdict = failing === 0
        ? `All ${results.length} pair(s) pass.`
        : invalidCount
          ? `${failing} of ${results.length} pair(s) did not pass; ${invalidCount} invalid pair(s) have no measured ratio. Report only measured ratios and identify invalid input separately.`
          : `${failing} of ${results.length} pair(s) fail. Report these with their ratios; do not describe them as hard to read.`;
      return { results, failing, passed, verdict };
    },
  }), 'loupe: contrast measurement');

  // -------------------------------------------------------------------------
  // loupe_scan - undecided design, with evidence
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.tools.register({
    name: 'loupe_scan',
    description:
      'Scan source for undecided-design patterns and report path:line evidence. Use when a user says a design '
      + 'looks generic, templated, or sloppy, or before writing a craft finding. Nineteen rules in four families: '
      + 'undecided default, borrowed personality, structural dishonesty, unfinished craft. A hit is a lead, not a '
      + 'finding: open the file and confirm what it renders before grading it.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory or file to scan. Relative paths resolve against the session working directory.' },
        minWeight: { type: 'number', enum: [1, 2, 3], description: '1 weak, 2 real smell, 3 strong signal. Default 1; use 3 to see only the likely problems.' },
        rules: stringArray('Limit to these rule ids. Omit to run all of them.'),
        family: { type: 'string', enum: ['undecided', 'borrowed', 'dishonest', 'craft'], description: 'Limit to one family.' },
        maxHitsPerRule: { type: 'number', description: 'Cap hits returned per rule. Default 5 for a compact result.' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          scanned: { type: 'object' },
          totalHits: { type: 'number' },
          groups: { type: 'array', items: { type: 'object' } },
          note: { type: 'string' },
        },
      },
      render(_args, value) {
        const v = /** @type {any} */ (value);
        if (!v.groups || v.groups.length === 0) {
          return [{ type: 'text', text: `${v.note || 'No hits.'}` }];
        }
        const lines = [
          `${v.totalHits} hits across ${v.groups.length} rules in ${v.scanned.files} files` +
          (v.scanned.skippedGenerated ? `, ${v.scanned.skippedGenerated} generated files skipped` : ''),
        ];
        for (const g of v.groups) {
          lines.push('', `[w${g.weight}] ${g.ruleId}  ${g.count} hit(s)  (${g.family})`);
          lines.push(`  ${g.title}`);
          for (const h of g.hits) lines.push(`  ${h.file}:${h.line}${h.note ? `  (${h.note})` : ''}`);
          if (g.omitted) lines.push(`  ... ${g.omitted} more`);
        }
        lines.push('', 'A hit is a lead. Open the file, confirm what it renders, then grade it.');
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    async execute(args) {
      const input = /** @type {any} */ (args || {});
      const target = targetPath(input.path);
      if (!target) {
        return {
          scanned: { root: input.path, files: 0, skippedGenerated: 0 },
          totalHits: 0,
          groups: [],
          note: `No such path: ${input.path}. Give a directory or file that exists in the session working directory.`,
        };
      }
      let ruleIds = Array.isArray(input.rules) && input.rules.length ? input.rules : null;
      if (input.family) {
        const inFamily = R.rules.filter((r) => r.family === input.family).map((r) => r.id);
        ruleIds = ruleIds ? ruleIds.filter((id) => inFamily.includes(id)) : inFamily;
      }
      const result = scanPath(target, {
        rulesDoc: R,
        minWeight: input.minWeight || 1,
        ruleIds,
        maxHitsPerRule: input.maxHitsPerRule || 5,
      });
      const families = [...new Set(result.groups.map((g) => g.family))];
      // "Nothing found" and "nothing looked at" are different answers. Report which one
      // this is, so a clean result is never mistaken for a passed review.
      let note;
      if (result.scanned.files === 0) {
        note = `${target} holds no files this scanner reads. It inspects source and style files (css, scss, html, jsx, tsx, vue, svelte, js, ts, dart, swift, kt, java, xml, svg, astro); a directory of images or compiled binaries will always come back empty.`;
      } else if (result.totalHits === 0) {
        note = `No hits in ${result.scanned.files} files. Nothing found is not proof of craft: run the nine-point checklist in references/slop-patterns.md.`;
      } else {
        note = `Families present: ${families.join(', ')}. ${R.families[families[0]]?.fix || ''}`;
      }
      return { ...result, note };
    },
  }), 'loupe: pattern scanner');

  // -------------------------------------------------------------------------
  // loupe_doc - one page, never the corpus
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.tools.register({
    name: 'loupe_doc',
    description:
      'Read one guidance file from Loupe\'s corpus: an Apple HIG page, one of the three spec packs, or a '
      + 'hand-written companion. Read before you cite; do not review from memory. To find the right slug, call '
      + 'loupe_about for the page list, or follow the load set loupe_spec returned.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Page slug or path: "buttons", "hig/tab-bars", "specs/fluent", "design-tokens", "slop-patterns".' },
        maxChars: { type: 'number', description: 'Cap returned characters. Default 120000; most pages fit.' },
      },
      required: ['name'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          path: { type: 'string' },
          chars: { type: 'number' },
          truncated: { type: 'boolean' },
          text: { type: 'string' },
          error: { type: 'string' },
          hint: { type: 'string' },
          note: { type: 'string' },
        },
      },
      render(_args, value) {
        const v = /** @type {any} */ (value);
        if (!v.ok) return [{ type: 'text', text: `${v.error}\n${v.hint || ''}`.trim() }];
        const head = `# ${v.path}  (${v.chars} chars${v.truncated ? ', truncated' : ''})`;
        return [{ type: 'text', text: `${head}\n\n${v.text}` }];
      },
    },
    async execute(args) {
      const input = /** @type {any} */ (args || {});
      return readReference(input.name, { maxChars: input.maxChars || 120000 });
    },
  }), 'loupe: reference reader');

  // -------------------------------------------------------------------------
  // loupe_about - what this is, and what it can reach
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.tools.register({
    name: 'loupe_about',
    description:
      'Describe Loupe: the binding-spec model, the provenance tags, what each platform deliberately does not '
      + 'publish, the rule families, and the reference inventory. Call it when you need a page slug, or when a '
      + 'user asks what this skill can check or what it refuses to invent.',
    parameters: {
      type: 'object',
      properties: {
        includeInventory: { type: 'boolean', description: 'List every reference page slug. Long; omit unless the caller needs to discover one.' },
      },
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          version: { type: 'string' },
          packs: { type: 'array', items: { type: 'object' } },
          provenance: { type: 'object' },
          unpublished: { type: 'object' },
          families: { type: 'array', items: { type: 'object' } },
          ruleCount: { type: 'number' },
          inventory: { type: 'object' },
        },
      },
      render(_args, value) {
        const v = /** @type {any} */ (value);
        const lines = [`Loupe ${v.version}`, '', 'Packs:'];
        for (const p of v.packs) lines.push(`  ${p.id.padEnd(9)} ${p.title}  -  ${p.authority}`);
        lines.push('', 'Provenance tags (tag every finding):');
        for (const [k, val] of Object.entries(v.provenance)) lines.push(`  ${k.padEnd(10)} ${val}`);
        lines.push('', 'What Apple deliberately does not publish - do not invent these:');
        for (const item of v.unpublished.apple) lines.push(`  - ${item}`);
        lines.push('', `Rule families (${v.ruleCount} rules total):`);
        for (const f of v.families) lines.push(`  ${f.label}: ${f.meaning} Fix: ${f.fix}`);
        if (v.inventory) {
          lines.push('', `Pages: ${v.inventory.hig.length} HIG, ${v.inventory.specs.length} spec pack(s), ${v.inventory.companions.length} companion(s).`);
          lines.push(`HIG slugs: ${v.inventory.hig.join(', ')}`);
        }
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    async execute(args) {
      const input = /** @type {any} */ (args || {});
      return {
        version: '1.1.0',
        packs: S.packs.map((p) => ({ id: p.id, title: p.title, authority: p.authority, covers: p.covers })),
        provenance: T.provenance,
        unpublished: T.unpublished,
        families: Object.entries(R.families).map(([id, f]) => ({ id, ...f })),
        ruleCount: R.rules.length,
        inventory: input.includeInventory ? listReferences() : undefined,
      };
    },
  }), 'loupe: self description');

  // -------------------------------------------------------------------------
  // Prompt section: the one rule that changes behaviour
  // -------------------------------------------------------------------------
  ctx.effect(() => ctx.systemPrompt.section({
    name: 'loupe',
    order: 60,
    text: [
      'Loupe design review is available through five tools: loupe_spec, loupe_contrast, loupe_scan, loupe_doc, loupe_about.',
      'For any design, UI, or accessibility request: call loupe_spec first and name the binding spec in your answer.',
      'Measure contrast with loupe_contrast instead of describing text as hard to read, and scan source with',
      'loupe_scan before writing a craft finding. Tag every finding with its provenance: apple-hig, wcag, platform,',
      'community, or judgment. Never present a community value as a platform requirement.',
    ].join(' '),
  }), 'loupe: prompt section');
}

/** Exported so `node --check` and a host can see the plugin declares no Config. */
export default { name, inject, apply };
