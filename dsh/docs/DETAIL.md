# Loupe

A design reviewer for DeepSeek Harness that grounds itself in the platform's own published
spec instead of a generic taste model.

## What it decides before it judges

Every review opens with one decision: **which spec is binding.** A bottom tab bar is correct on
iOS and wrong on a desktop web app, and putting Material's navigation rail on an iOS build is a
defect rather than compliance. `loupe_spec` makes that decision from the request, or takes it
explicitly, and returns the files to load before writing a finding.

Four packs:

| Pack | Binding for |
| --- | --- |
| Apple Human Interface Guidelines | iPhone, iPad, Mac, or a framework shipping to them |
| Material 3 | Android, Compose, or Flutter following Material |
| Microsoft Fluent | Windows desktop: WinUI, WPF, or Electron and Tauri on Windows |
| WCAG 2.2 web baseline | Any web surface, and the floor under every other pack |

## The five tools

| Tool | Answers |
| --- | --- |
| `loupe_spec` | Which spec governs, and what to load |
| `loupe_contrast` | The actual ratio for a colour pair, against the right threshold |
| `loupe_scan` | Where source shows undecided design, with `path:line` |
| `loupe_doc` | One guidance page, quoted before it is cited |
| `loupe_about` | What the skill checks, and what it refuses to invent |

### loupe_spec

Takes a request or a description of the build, detects the platform from its vocabulary, and
returns the load plan: nine always-load files, the pack's platform rows, whatever you name as on
screen, and a budget. Past twenty files the answer says so, because at that point the review is
reading the corpus instead of the design.

Pass `pack` to force one when the user says where they ship. Cross-platform builds get both
packs plus the collisions to watch: tab bar versus `NavigationBar`, 44 pt versus 48 dp, title case
versus sentence case, two appearances versus three.

### loupe_contrast

Replaces "hard to read" with a number. Accepts pairs or a whole palette, and grades each against
the Apple HIG guidance by default:

- 4.5:1 up to 17 pt
- 3:1 at 18 pt and above, or for bold text
- 3:1 for non-text elements and control boundaries (WCAG 2.2 SC 1.4.11)

Select `pack: "web"` for WCAG 2.2 SC 1.4.3 text thresholds: large-scale roman text is at least 18 pt, or 14 pt bold; otherwise use 4.5:1. The Apple bold rule is not a WCAG web pass.

A translucent colour is composited onto its backdrop and the assumption is reported, so a
`rgba()` value never quietly produces a meaningless ratio.

### loupe_scan

Nineteen rules in four families, each reported with a file and line:

| Family | What went wrong |
| --- | --- |
| Undecided default | A value arrived from a template or a model's prior |
| Borrowed personality | Style that belongs to a different product or medium |
| Structural dishonesty | Decoration implying meaning the content does not have |
| Unfinished craft | The last five percent was never done |

It skips minified and generated output. On an 8,711-file production tree that rule takes the
report from 280 hits to 107 without losing a true positive, which is the difference between a
report a reviewer trusts and one they ignore.

A hit is a lead, not a finding. Confirm what the code renders before grading it.

### loupe_doc and loupe_about

`loupe_doc` returns one page: an Apple HIG page, a spec pack, or a companion such as
`design-tokens` or `slop-patterns`. Read before citing; the skill does not review from memory.

`loupe_about` returns the provenance tags, the rule families, and — importantly — the list of
things the platforms deliberately do not publish: Apple's system colour hex values, motion
durations, spacing scales, corner radii, shadow values. Knowing those are missing is what stops a
review inventing them.

## Provenance

Every finding carries a tag, because "Apple says" and "I think" are not the same claim:

| Tag | Meaning | Gradeable |
| --- | --- | --- |
| `apple-hig` | Published by Apple on the named page | Yes |
| `wcag` | A WCAG 2.2 success criterion | Yes |
| `platform` | Published by Material or Fluent | Within that platform |
| `community` | Widely used, published by nobody | No — a note |
| `judgment` | Loupe's opinion | No — a note |

A `community` or `judgment` finding can never be Critical. If your fixes would leave the design
indistinguishable from a template, the review has gone too far.

## Limits

- No screenshot analysis. `loupe_contrast` needs real colour values; a JPEG sample is an estimate
  and is reported as one.
- `loupe_scan` finds patterns in source. It cannot see a rendered screen, and a clean scan is not
  proof of craft.
- Fluent's Mica, High contrast behaviour, and multi-monitor menu placement cannot be verified
  without running the app. The spec pack says so rather than guessing.
- The engine is read-only. Nothing here modifies a workspace.
