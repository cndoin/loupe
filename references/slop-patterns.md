# Slop patterns

> Hand-written companion to `SKILL.md`. Load whenever a review reaches Lens 3 (craft), whenever a
> user says a design "looks generic", "looks AI-made", "is sloppy", or asks to de-slop, and whenever
> you are about to write a paragraph in Craft notes.
>
> **The rule ids below are the contract.** `data/rules.json` is the machine-readable source the
> scanner and the DSH plugin compile from, and every rule must be named here with the same id.
> `node scripts/validate.mjs` fails when the two drift apart.

"Slop" is not ugliness. It is a design where nothing was decided: every value is the first one a
generator reaches for, so the result is the average of every page ever made. A reviewer's job is to
name *which* decisions are missing, with evidence —not to declare a vibe.

Two rules for using this file:

1. **A pattern is a lead, not a finding.** Confirm it against the artifact, and cite where it is.
2. **Slop is graded High at most.** It is real friction and it is worth fixing, but it never
   outranks an accessibility failure. Keep it out of the Critical section.

## Run the scanner first

When you have source, run the scanner before reading the design, so the findings are counted rather
than felt:

```bash
node scripts/slop-scan.mjs src/                    # summarize by rule
node scripts/slop-scan.mjs src/ --json             # machine-readable, for a report appendix
node scripts/slop-scan.mjs app/src --ignore node_modules,dist,build
node scripts/slop-scan.mjs src/ --min-weight 3     # only the strong signals
node scripts/slop-scan.mjs --explain hero-gradient # what a rule means and how to fix it
node scripts/slop-scan.mjs --list-rules
```

In DeepSeek Harness the same engine is available as the `loupe_scan` tool, which takes `path`,
`minWeight`, `rules`, and `family`.

A hit carries `path:line` and a rule id. A hit is a place to look; the finding is what you write
after looking. Rules with a weight of 3 are the strong signals; weight 1 are smells.

## The four families

Every pattern below belongs to one family. Naming the family in a finding makes it actionable,
because each family has a different fix.

| Family | id | What went wrong | The fix |
| --- | --- | --- | --- |
| **Undecided defaults** | `undecided` | A value arrived from a template, a framework default, or a model's prior | Decide it, write it down, apply it everywhere |
| **Borrowed personality** | `borrowed` | Style that belongs to a different product or a different medium | Ground the visual world in this product's own subject |
| **Structural dishonesty** | `dishonest` | Decoration that implies meaning the content does not have | Remove it, or make it say something true |
| **Unfinished craft** | `craft` | The last 5% was never done | Fix the specific measurable detail |

## Undecided default

### The three palettes that arrive uninvited {#hero-gradient}

Three looks dominate generated interfaces, and each is a template wearing a costume:

1. **Warm cream + high-contrast serif + terracotta accent.** Signals "editorial" without saying
   anything editorial.
2. **Near-black + one acid-green or vermilion accent.** Signals "developer tool" for any product.
3. **Hairline rules, zero radius, dense columns.** Signals "newspaper" for any product.

A palette that arrives with no reason rooted in the product is a default. The finding is not
"change the color"; it is "name what this product's world looks like, and derive the palette from
it".

Weight 3 across the three rules below: `hero-gradient`, `palette-cream-serif`, `palette-acid-accent`.

### The hero made of a number and a gradient {#number-gradient-hero}

A large figure over a small label, with a gradient accent behind it, is the single most reproducible
"designed" hero in generated UI. It appears on pricing pages, dashboards, and marketing sites
regardless of subject.

Related rule: `hero-gradient`. Weight 2. Fix: ask what the *one claim* is, and whether a number is
the evidence or the decoration.

### Purple-to-blue gradients {#gradient-generic}

Not wrong by itself, but it is the most common generated gradient in existence, which makes it carry
no information. If a gradient appears, it should map to something —depth, a data range, light
direction.

Rule: `hero-gradient`. Weight 2.

### Gradient-filled headline text {#gradient-text}

A headline whose fill is a gradient loses contrast at one end of the ramp, disappears in
`forced-colors` and Windows High contrast, and cannot be selected cleanly.

Rule: `gradient-text`. Weight 2. Fix: a solid colour, and spend the boldness on one real decision.

### The pill badge above the headline {#pill-badge}

A small rounded label with an emoji or a dot, sitting above an `h1`, announcing a category or a
status. It is the most-copied hero ornament of the last three years.

No scanner rule; it is a component-level judgment. Weight 1.

### Three icon cards in a row {#three-cards}

Feature sections built as exactly three equal cards, each an icon, a bold line, and two lines of grey
text. Three is not a decision; it is a grid that happened.

Weight 2. The question to ask: does the content have three parts, or did the layout ask for three?

### 01 / 02 / 03 markers on content that is not a sequence {#number-markers}

Numbering is a promise of order. If the items could be reordered without loss, the numbers are
decoration, and they are structural dishonesty.

Rule: `number-markers`. Weight 2.

### Every card the same, at every level {#uniform-cards}

One radius, one shadow, one padding, applied to a hero, a settings row, and a marketing tile. When
hierarchy is flat, nothing is emphasised, which means nothing was prioritised.

Rule: `uniform-cards`. Weight 2.

### Uniform section spacing with no rhythm {#uniform-rhythm}

Every vertical section gap identical, so the page reads as a list of equal blocks. Real layouts group
and separate: tight inside a group, wide between groups.

Weight 1.

### Uppercase letter-spaced eyebrows {#uppercase-eyebrow}

One eyebrow can orient a reader. An uppercase, letter-spaced label above *every* section is a
template habit rather than a decision.

Rule: `uppercase-eyebrow`. Weight 1.

### Decorative orbs, dot grids, and wave dividers {#orb-decoration}

Wavy SVG dividers, dot grids, blur circles, and "orb" background blobs. They occupy vertical space
and communicate nothing.

Rule: `orb-decoration`. Weight 1.

## Borrowed personality

### A serif chosen to signal taste {#display-serif}

High-contrast display serifs (Playfair, Cormorant, DM Serif, Instrument Serif, and their cousins) are
the default "make it feel designed" move. They are legitimate for editorial and luxury work and
wrong for a dashboard.

Part of `palette-cream-serif`. Weight 2. The question: does the subject have a typographic
tradition, and is this it?

### Mono used as decoration {#mono-decoration}

Monospace for labels, eyebrows, or captions to look technical. Mono's job is aligned digits and code.
Using it as texture is borrowed personality.

Weight 1.

### Glassmorphism off an Apple platform {#glass-on-content}

Blur, translucency, and hairline highlights copied from Apple's material onto a web or Android
product with no system material behind it. The look is not the point; the system that made the look
adapt is.

Rule: `glass-on-content`. Weight 2. Cross-reference `hig/liquid-glass.md` for what the real thing has
to do.

### An Apple aesthetic on a non-Apple product {#apple-look-elsewhere}

System font stack, iOS-like sheets, and a Cupertino-flavoured tab bar on an Android build or a
desktop web app. Per `cross-platform.md`, this is a per-component decision that must be made
deliberately, not inherited.

Weight 2.

### Emoji as iconography {#emoji-as-icon}

Emoji in a nav, a feature list, or a button label. They render inconsistently across platforms,
carry their own colour and personality, and cannot be weighted to match text.

Rule: `emoji-as-icon`. Weight 2. The rule matches pictographs only: a checkmark or an arrow in a
string is text, not an icon decision, so dingbats are excluded on purpose.

## Structural dishonesty

### Statistics with no source and no scale {#unmeasured-number}

"10× faster", "99.9% uptime", "trusted by thousands" with no attribution, no baseline, and no number
the reader can check.

Rule: `unmeasured-number`. Weight 2.

### A fake dashboard {#fake-dashboard}

Charts and metrics rendered as decoration in marketing or onboarding: a bar chart with no axis, a
sparkline climbing to the right, a "live" number that never changes. Content that pretends to be data
is the same class of problem as a fake Apple Pay button —a convincing recreation is still a
recreation.

No single scanner rule; grade it with `unmeasured-number` when a number is involved. Weight 3 in a
product surface, 1 on a marketing page.

### Testimonial cards with initials {#testimonial-filler}

Three quotes, three initials in circles, three roles, no names that resolve to anyone.

Rule: `testimonial-filler`. Weight 1.

### Icons that all mean the same thing {#generic-icon-set}

Lightning, shield, sparkle, rocket, check —the generic icon set. Each says "good thing" rather than
naming a capability.

Weight 2.

### Empty states that apologise {#apologetic-empty-state}

"Nothing here yet", "No data", with no next action. Apple's rule is that empty screens invite the
next action (`hig/writing.md`). This one bridges craft and content.

Weight 2.

## Unfinished craft

These are measurable, so grade them precisely.

| Pattern | Rule id | Weight | What "finished" looks like |
| --- | --- | --- | --- |
| Focus ring removed | `focus-ring-removed` | 3 | Never. `:focus-visible` with a visible indicator |
| Placeholder as the only label | `placeholder-as-label` | 3 | A real label on every field |
| Icon-only control with no name | `icon-button-unlabeled` | 3 | `aria-label`, or the platform equivalent |
| Animation with no reduced-motion branch | `reduced-motion-missing` | 3 | Pause and reduce, and respect the setting |
| Phone-width literals | `fixed-width-layout` | 2 | Size classes, container queries, or max-width |
| Mixed radius values | `uniform-cards` | 2 | 3— radii, one per hierarchy level, and they differ |
| Bordered **and** shadowed **and** rounded cards | `shadow-border-radius` | 1 | One separation device per level |
| Transition on every property | `transition-all` | 1 | Transition what changes |

Plus these, which need a reader rather than a regex:

| Pattern | Weight | What "finished" looks like |
| --- | --- | --- |
| Optical misalignment | 2 | Icon and text baselines agree; equal-importance buttons are equal height |
| Mixed type sizes off any scale | 2 | 5— steps, and you can name the scale |
| Hover states on some interactive elements only | 2 | Every one, or none |
| Text truncation with no way to read the rest | 2 | Tooltip, expandable row, or wrapping |
| Disabled submit with no explanation | 2 | Explain why, or stay enabled and explain on click |
| Grey-on-grey secondary text below 4.5:1 | 3 | Measure it with `contrast.mjs` |
| Auto-playing motion with no pause | 3 | Pause control, and respect reduced motion |

The weight-3 rows overlap with accessibility and are graded **Critical** when they actually break,
per `design-tokens.md`. The weight here describes how reliably the pattern indicates slop, not
severity.

## Craft floor checklist

Before you say a design is finished, check these nine. Any one failing is a concrete finding, not a
taste opinion.

1. **One decision per level.** Radius, shadow, border, spacing, and type step are each one value per
   hierarchy level, and the levels differ.
2. **A scale exists.** Spacing on a 4/8 base, type in 5— steps, radii in 3— steps. Say what the
   scale is; if you cannot, there isn't one.
3. **All six states.** Default, hover, focus-visible, active, disabled, loading —on every
   interactive element.
4. **Focus is visible and beautiful.** A designed focus indicator, not the browser default and not
   nothing.
5. **Text survives its container.** Longest realistic string, largest text setting, narrowest width.
6. **Numbers are aligned.** Tabular figures in tables and metrics; decimals line up.
7. **Icons are weight-matched to adjacent text** and share one visual language.
8. **One signature element.** Something this product would be recognised by. Everything around it is
   quiet.
9. **One accessory removed.** Name what you would cut. If nothing can go, say the design is lean and
   mean it.

## How to write a slop finding

Bad, and useless:

> The design feels generic and templated.

Good, and actionable:

> **What**: The hero is a large figure (`12,400`) over a small uppercase label (`TEAMS ONBOARD`),
> with a purple-to-blue gradient behind it. The same construction appears on three of the four
> marketing screens.
> **Why**: It is the default "designed" hero in generated UI, and it carries no claim about this
> product —the number has no unit, no baseline, and no source. Rule `hero-gradient`, family
> `undecided`.
> **Fix**: Name the one claim the page makes. If the claim is speed, show a real before/after with
> units and a source. If it is trust, show the actual customers, named and linked. Then derive a
> palette from the product's own world —this is a scheduling tool for clinics, so the reference
> material is appointment cards and chart paper, not a SaaS gradient.

Note what the good version does: it locates the pattern, names the family, cites the rule id and the
artifact, and gives a direction rather than a taste verdict.

## What is not slop

Do not flag these, and say so when a user asks:

- **A deliberately quiet utility.** A calculator, a settings pane, a CLI wrapper. Restraint is the
  right answer and is worth stating as a strength.
- **A design system used consistently.** If every screen shares a scale and states, that is the
  opposite of slop even if the palette is plain.
- **One bold choice.** A single loud element with everything else quiet is composition, not
  decoration.
- **Density that serves an expert.** Trading screens are dense on purpose. Judge whether the density
  is earned by the task, not against a marketing page.
- **Brand color on a primary action.** That is what brand color is for (`hig/branding.md`).
