# AGENTS.md

Operating manual for AI agents working in this repository, or using it from another project.

## What this repository is

Loupe is a design reviewer that grounds itself in the platform's own published spec instead of a
generic taste model. `SKILL.md` is the universal skill; `dsh/` is the DeepSeek Harness plugin.
Both are thin shells over one shared engine in `lib/`.

Three claims distinguish it, and they are worth preserving in any change:

1. It names **which spec is binding** before it writes a finding.
2. It **measures** instead of estimating.
3. It **tags the provenance** of every finding, so a platform requirement is never confused with
   opinion.

By the numbers: 124 Apple HIG pages, 3 non-Apple spec packs, 7 hand-written companions, 19 lint
rules in 4 families, 4 spec packs, 4 tier-1 files plus 5 always-load pages, 15 evals.

## The architecture, and why it is shaped this way

```
data/*.json   <- single source of truth, never duplicated in prose
     |
lib/*.js      <- the only implementation of the math and the rules
     |
     +--> scripts/loupe.mjs   (terminal CLI)
     +--> dsh/index.js        (5 DSH tools)
```

**The terminal and the plugin cannot disagree.** Both import `lib/`. There is one implementation of
`contrastRatio()` and one definition of each rule. If you find yourself writing a number or a regex
in a second place, stop: put it in `data/` and read it from there.

## Running a design review

1. Read `SKILL.md` in full. It defines the spec-selection table, the eight Apple principles, the five
   lenses, the report format with provenance tags, and improvement mode.
2. Pick the binding spec, and name it in the report header. This is the first decision and it
   changes every finding.
   ```bash
   node scripts/loupe.mjs spec "<what you are building>"
   ```
3. Load per `references/routing-index.md`, four tiers: tier 1 always (9 files), exactly one spec
   pack, the rows for what is actually on screen, then on-demand pages only when the artifact names
   them. A typical review is 14-18 files; past 20 the answer is reading the corpus instead of the
   design, and `loupe_spec` says so.
4. Measure before writing findings.
   ```bash
   node scripts/loupe.mjs contrast "#<fg>" "#<bg>" --size <pt> [--weight <w>] [--ui]
   node scripts/loupe.mjs scan <path> --min-weight 2
   ```
   For web text use `--pack web` (or the web review pack); the default Apple HIG bold rule is not WCAG 1.4.3.
5. Quote the guideline and cite it as `file.md > Heading`. Tag every finding `apple-hig`, `wcag`,
   `platform`, `community`, or `judgment`. `community` and `judgment` can never be Critical.
6. Write the report in the `SKILL.md` format: header, Summary, Critical, Improvements, Craft notes,
   What works, Platform notes.

## File map

| Path | Role | Edit by hand? |
| --- | --- | --- |
| `data/tokens.json` | Type floors, contrast thresholds, hit targets, 5 type scales, motion, and what the platforms do not publish | Yes, with a `cite` |
| `data/rules.json` | The 19 lint rules, their families and weights | Yes |
| `data/specs.json` | The 4 packs, detection signals, tier-1 set, load budget | Yes |
| `lib/contrast.js` | `parseColor`, `composite`, `luminance`, `contrastRatio`, `textThreshold`, `evaluate` | Yes |
| `lib/slop.js` | Rule compilation, generated-file skip, scanning, formatting | Yes |
| `lib/report.js` | One report model, rendered as text, Markdown, or JSON | Yes |
| `lib/repo.js` | Corpus resolution, load planning, principles | Yes |
| `lib/data.js` | Ground-truth loading and pack detection | Yes |
| `scripts/loupe.mjs` | Unified CLI: `spec`, `contrast`, `scan`, `doc`, `about`, `review` | Yes |
| `scripts/contrast.mjs` | Standalone contrast CLI | Yes |
| `scripts/slop-scan.mjs` | Standalone scanner CLI | Yes |
| `scripts/validate.mjs` | This repository's own consistency checks | Yes |
| `scripts/pull-hig.mjs` | Pull pipeline, Node 18+, no dependencies | Yes |
| `dsh/index.js` | The 5 DSH tools and the prompt section | Yes |
| `dsh/package.json` | Bundle manifest: `dsh.bundle.patch`, `exports`, `files` | Yes |
| `dsh/cordis.patch.yml` | The one row that inserts the plugin | Yes |
| `dsh/icon.svg` | Plugin icon, 36x36, stroke-only barrel so the lens reveals the background | Yes |
| `dsh/locale/en.json`, `zh.json` | Display metadata | Yes |
| `dsh/docs/DETAIL.md` | The plugin's detail page | Yes |
| `SKILL.md` | The universal skill | Yes |
| `AGENTS.md` | This file | Yes |
| `README.md` | Installation and overview, in Chinese | Yes |
| `.cursorrules`, `GEMINI.md` | Entry points for other hosts (kept identical) | Yes |
| `references/routing-index.md` | Four-tier loading protocol and keyword shortcuts | Yes |
| `references/design-tokens.md` | Graded numbers with provenance, plus what Apple leaves open | Yes |
| `references/slop-patterns.md` | The four families, graded patterns, nine-point craft floor | Yes |
| `references/specs/material-3.md` | Material 3 roles, type, shape, window classes, motion, Apple collisions | Yes |
| `references/specs/fluent.md` | Fluent: Mica vs Acrylic, three appearances, snap, keyboard, unverifiable states | Yes |
| `references/specs/web-baseline.md` | WCAG 2.2 floor, preference queries, six states, forms, semantics | Yes |
| `references/cross-platform.md` | Apple's vocabulary in Flutter, React Native, Tauri, Electron terms | Yes |
| `references/code-audit.md` | Code patterns for Apple Pay, Liquid Glass, foldable adaptation | Yes |
| `references/heritage.md` | Archived guidelines 1980-2014, mapped to today's; never overrides a page | Yes |
| `references/hig/liquid-glass.md` | Curated Liquid Glass guide; the pull script never touches it | Yes |
| `references/hig-lookup.md` | Generated table with Apple's summaries, change dates, omitted pages | No, re-run the script |
| `references/hig/*.md` | 124 generated pages in Apple's wording | No, re-run the script |
| `skills/loupe/SKILL.md` | Packaged entry point for hosts that read `skills/<name>/` | Yes |
| `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/` | Plugin and marketplace manifests | Yes |

## Checks before finishing any change

```bash
node --check lib/index.js
node --check dsh/index.js
Get-ChildItem scripts -Filter *.mjs | ForEach-Object { node --check $_.FullName }
node scripts/validate.mjs --strict --routes   # must be clean
```

`validate.mjs` is the important one. It fails on:

- a `references/...` path named in `SKILL.md` or `routing-index.md` that does not exist;
- a HIG page in no routing table;
- a rule in `data/rules.json` that `references/slop-patterns.md` never names;
- a family whose label the prose never names;
- a number in `data/tokens.json` that `references/design-tokens.md` never states;
- a `data/tokens.json` `cite` pointing at a missing page;
- a rule naming an unknown family, weight, or `fileType`;
- a regex that does not compile with the flags the engine will use;
- a `doc://` scheme leaked from Apple's DocC JSON;
- a generated page with no source header;
- a manifest pointing at nothing;
- a DSH bundle missing its patch, icon, locale, or detail file;
- a plugin importing a package that will not resolve in the profile.

**This is why the project stays coherent.** Drift between data and prose becomes a failing check
instead of a bug a user finds. When you add a rule, add it to both places or the check fails.

The validator treats a bare `` `name.md` `` token as `references/hig/name.md`. Any hand-written
companion must be written with its directory, as `` `references/code-audit.md` ``. That is
deliberate: ambiguous paths are how a routed file goes missing.

## Four behaviours worth knowing before you change them

- **The scanner skips generated sources.** `isGeneratedSource()` drops minified files, single-line
  bundles, `lib/`, `dist/`, `build/`, and lines over 2000 characters. Measured on an 8,711-file
  production tree: 280 hits without the rule, 107 with it, no loss of true positives on the fixture.
  That difference is why a reviewer trusts the report.
- **Emoji matching is pictographs only.** `U+1F000-1F2FF`, `U+1F300-1FAFF`, `U+2600-26FF`, in
  that order so the character class is valid. Dingbats (`U+2700-27BF`) are excluded, because a
  checkmark or an arrow in a string is text, not an icon decision.
- **A pair line is order-independent.** `"fg bg [size] [weight] [ui]"` — `ui` is a flag, a number is
  the size, a named weight must be one of `regular`, `normal`, `medium`, `semibold`, `bold`,
  `heavy`, or `black` (case-insensitive), and a size of 0 means unknown. Parsing by position once put
  `ui` into the weight slot and graded a control boundary as 0 pt body text.
- **`ui` short-circuits the size threshold.** A non-text element is graded against
  `contrast.nonTextRatio` (3:1) regardless of the size supplied, per WCAG 1.4.11.

## Refreshing the references

```bash
node scripts/pull-hig.mjs                 # pull from developer.apple.com into references/
node scripts/pull-hig.mjs --cache .cache  # keep the raw JSON for fast re-runs
```

Options: `--out <dir>`, `--lookup <file>`, `--cache <dir>`, `--concurrency <n>`, `--no-prune`,
`--force-prune`, `--help`.

The script crawls Apple's six HIG sections and their sub-collections, keeps every page that applies
to iOS, iPadOS, or macOS, omits Apple-only hardware and services listed in `OMITTED_PAGES` with a
reason recorded in `hig-lookup.md`, renders Apple's JSON to Markdown faithfully, relabels platform
headings by device class, and prunes generated files for pages Apple removed. Curated files are
never pruned: a file must both live in `references/hig/` and carry a `> Source: <https://developer.apple.com/...`
header before it can be removed.

After a run: review `git diff --stat`, spot-check a changed page, run the checks above, refresh
`liquid-glass.md` if a page it links to changed, and update the page counts in `README.md`,
`SKILL.md`, and this file. A run that would prune more than a tenth of the files stops and asks for
`--force-prune`.

## Conventions

- Keep `SKILL.md` at or under about 450 lines. It loads in full whenever the skill triggers.
- Apple's text in `references/hig/` is quoted, not paraphrased. Cross-platform translation lives in
  `references/cross-platform.md`, `references/specs/`, and `liquid-glass.md`; code patterns live in
  `code-audit.md`.
- `references/heritage.md` is the opposite: it summarizes the archived editions in our own words.
  Do not add the archived PDFs or long excerpts, and keep its "Superseded advice" table in step.
- The same rule applies to `references/specs/`: summarize Material and Fluent in our own words,
  never paste their documentation, and never present a non-Apple value as an Apple requirement.
- Do not add pages to `references/hig/` by hand. Change `OMITTED_PAGES` or the platform rule in the
  script instead. A hand-written file there must be registered in `CURATED_FILES` and must open with
  `> Curated guide` so prune can never mistake it for output.
- Every number in a hand-written file carries a provenance tag. An untagged number is a bug.
- Every finding carries a tag. `community` and `judgment` are notes, never requirements.
- Nothing in `lib/` or `dsh/` writes to the workspace. A review is read-only.
- Commit generated changes separately from hand-written changes.
- Do not commit `.cache/`, `.omc/`, or other local state.

## Writing files on Windows

A PowerShell `Get-Content -Raw` / `Set-Content` round-trip reads UTF-8 as the ANSI code page and
corrupts every non-ASCII character: an em dash becomes a pair of CJK code points, and `x` (U+00D7)
becomes something else entirely. This repository was damaged once by exactly that.

Use Node for any file whose content is not pure ASCII:

```js
const fs = require('node:fs');
let text = fs.readFileSync(path, 'utf8');
text = text.split('old').join('new');
fs.writeFileSync(path, text, 'utf8');
```

If a corruption does happen, check it before trusting the result:
`node -e "const t=require('fs').readFileSync(p,'utf8'); console.log([...new Set([...t].filter(c=>c.codePointAt(0)>127).map(c=>c.codePointAt(0).toString(16)))])"`
