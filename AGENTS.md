# AGENTS.md

Operating manual for AI agents working in this repository, or using it from another project.

## What this repository is

Loupe: a design-review skill for AI agents. `SKILL.md` is the skill. It routes into a corpus of 123 Apple HIG pages
pulled from developer.apple.com, one curated Liquid Glass guide, three non-Apple spec packs
(Material 3, Fluent, WCAG web baseline), a file of graded numbers with provenance tags, a slop
pattern catalog, four hand-written companions, and three zero-dependency scripts.

The distinguishing claim against other HIG skills is narrow and worth preserving: this one names
**which spec is binding** before it writes a finding, **measures** instead of estimating, and
**tags the provenance** of every number so Apple's requirements are never confused with opinion.

## Running a design review

1. Read `SKILL.md` in full. It defines the spec-selection table, the eight Apple principles, the five
   lenses, the report format with provenance tags, and improvement mode.
2. Pick the binding spec: Apple HIG, Material 3, Fluent, or the WCAG baseline. Name it in the report
   header. This is the first decision and it changes the findings.
3. Open `references/routing-index.md` and follow its four tiers:
   - **Tier 1** —nine files, always: `accessibility`, `layout`, `typography`, `color`,
     `design-principles`, `writing`, `dark-mode`, `icons`, plus `references/design-tokens.md`.
   - **Tier 2** —exactly one spec pack.
   - **Tier 3** —the rows for what is actually on screen.
   - **Tier 4** —on-demand pages, only when the artifact names them.
   Never load all 124 pages. A typical review is 14 to 18 files.
4. Measure before writing findings:
   ```bash
   node scripts/contrast.mjs "#<fg>" "#<bg>" --size <pt> --weight <weight>
   node scripts/slop-scan.mjs <path> --min-weight 2
   ```
5. Quote the guideline and cite it as `file.md —Heading`. Tag each finding `apple-hig`, `wcag`,
   `platform`, `community`, or `judgment` —see the provenance table in `references/design-tokens.md`.
6. Write the report in the `SKILL.md` format: header, Summary, Critical, Improvements, Craft notes,
   What works, Platform notes.

## File map

| Path | Role | Edit by hand? |
| --- | --- | --- |
| `SKILL.md` | The skill: spec selection, principles, lenses, report format, improvement mode | Yes |
| `AGENTS.md` | This file | Yes |
| `README.md` | Installation and overview for people | Yes |
| `.cursorrules` | Entry point for Cursor | Yes |
| `GEMINI.md` | Entry point for Antigravity (kept identical to `.cursorrules`) | Yes |
| `references/routing-index.md` | Four-tier loading protocol and keyword shortcuts | Yes |
| `references/design-tokens.md` | Graded numbers with provenance tags, plus what Apple leaves open | Yes |
| `references/slop-patterns.md` | Four families of undecided design, graded patterns, nine-point craft floor | Yes |
| `references/specs/material-3.md` | Material 3: roles, type, shape, window classes, motion, Apple collisions | Yes |
| `references/specs/fluent.md` | Fluent: Mica vs Acrylic, three appearances, snap, keyboard, unverifiable states | Yes |
| `references/specs/web-baseline.md` | WCAG 2.2 floor, preference queries, six states, forms, semantics | Yes |
| `references/cross-platform.md` | Apple's vocabulary in Flutter, React Native, Tauri, Electron terms | Yes |
| `references/code-audit.md` | Code patterns for Apple Pay, Liquid Glass, and foldable adaptation | Yes |
| `references/heritage.md` | Archived guidelines 1980—014, mapped to today's; never overrides a page | Yes |
| `references/hig/liquid-glass.md` | Curated Liquid Glass guide; the pull script never touches it | Yes |
| `references/hig-lookup.md` | Generated table with Apple's summaries, change dates, omitted pages | No, re-run the script |
| `references/hig/*.md` | 123 generated pages in Apple's wording | No, re-run the script |
| `scripts/pull-hig.mjs` | Pull pipeline, Node 18+, no dependencies | Yes |
| `scripts/contrast.mjs` | WCAG contrast with the right threshold for the type size | Yes |
| `scripts/slop-scan.mjs` | Undecided-design patterns with `path:line` evidence | Yes |
| `scripts/validate.mjs` | This repository's own cross-reference and manifest checks | Yes |
| `skills/loupe/SKILL.md` | Packaged entry point for hosts that read `skills/<name>/` | Yes |
| `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/` | Plugin and marketplace manifests | Yes |

## Checks before finishing any change

```bash
node --check scripts/pull-hig.mjs
node --check scripts/contrast.mjs
node --check scripts/slop-scan.mjs
node --check scripts/validate.mjs
node scripts/validate.mjs --routes      # must be clean; 124/124 pages routed
node scripts/validate.mjs --strict      # warnings are errors
```

`validate.mjs` is the important one. It fails on: a `references/...` path named in `SKILL.md` or
`routing-index.md` that does not exist; a HIG page in no routing table; a frontmatter problem; a
`doc://` scheme leaked from Apple's DocC JSON; a generated page with no source header; a manifest
pointing at nothing; and a page cited by `design-tokens.md` that is missing.

Note that the validator treats a bare `` `name.md` `` token as `references/hig/name.md`. So any
hand-written companion must be written with its directory, as `` `references/code-audit.md` ``.
Writing `` `code-audit.md` `` resolves to a file that does not exist and fails the check. This is
deliberate: ambiguous paths are how a routed file goes missing.

Two script behaviours worth knowing before you change them:

- `slop-scan.mjs` skips minified and generated files (`lib/`, `dist/`, single-line bundles, lines
  over 2000 characters). Without that rule, a build output floods the report and reviewers stop
  trusting it. Measured on an 8,711-file production tree: 280 hits before the rule, 114 after, with
  no loss of true positives on the fixture.
- `slop-scan.mjs` matches only pictographic emoji (U+1F300-|+1FAFF, U+1F000-|+1F2FF,
  U+2600-|+26FF). Dingbats (U+2700-|+27BF) are excluded on purpose, because a checkmark or arrow in
  a string is text, not an icon decision.

## Refreshing the references

```bash
node scripts/pull-hig.mjs                 # pull from developer.apple.com into references/
node scripts/pull-hig.mjs --cache .cache  # also keep the raw JSON for fast re-runs
```

Options: `--out <dir>`, `--lookup <file>`, `--cache <dir>`, `--concurrency <n>`, `--no-prune`,
`--force-prune`.

What the script does: it crawls Apple's six HIG sections and their sub-collections, keeps every page
that applies to iOS, iPadOS, or macOS, omits Apple-only hardware and services listed in
`OMITTED_PAGES` with a reason recorded in `hig-lookup.md`, renders Apple's JSON to Markdown
faithfully, relabels platform headings by device class, and prunes generated files for pages Apple
removed. Curated files are never pruned.

After running it: review `git diff --stat`, spot-check a changed file, run the checks above, refresh
`liquid-glass.md` if a page it links to changed, and, if pages were added or removed, update the
page counts in `README.md`, `SKILL.md`, and this file, and add or remove the page in
`references/routing-index.md`. A run that would prune more than a tenth of the files stops and asks
for `--force-prune`.

## Conventions

- Keep `SKILL.md` at or under about 450 lines. It loads in full every time the skill triggers.
- Apple's text in `references/hig/` is quoted, not paraphrased. Cross-platform translation lives in
  `references/cross-platform.md`, `references/specs/`, and `liquid-glass.md`; code patterns live in
  `code-audit.md`.
- `references/heritage.md` is the opposite: it summarizes the archived editions in our own words.
  Don't add the archived PDFs or long excerpts, and keep its "Superseded advice" table in step.
- The same rule applies to `references/specs/`: summarize Material and Fluent in our own words,
  never paste their documentation, and never present a non-Apple value as an Apple requirement.
- Don't add pages to `references/hig/` by hand. Change `OMITTED_PAGES` or the platform rule in the
  script instead. A hand-written file there must be registered in `CURATED_FILES` and must open with
  `> Curated guide` so prune can never mistake it for output.
- Every number in a hand-written file carries a provenance tag. An untagged number is a bug.
- Commit generated changes separately from hand-written changes.
- Do not commit `.cache/`, `.omc/`, or other local state.
