# Design tokens and hard numbers

> Hand-written companion to `SKILL.md`. This is the only file in the skill that carries values a
> reviewer can compare a build against. Every number is tagged with where it comes from, because
> three different kinds of number end up in a design review and conflating them is the most common
> way an agent invents a guideline.

## Provenance tags

| Tag | Meaning | May it be graded? |
| --- | --- | --- |
| `apple-hig` | Published by Apple on the page named. Quoted or directly tabulated. | Yes —blocking |
| `wcag` | WCAG 2.2 success criterion. Do not conflate its large-text definition with Apple’s contrast guidance. | Yes —blocking |
| `platform` | Published by another platform's guidelines (Material, Fluent). | Yes —within that platform |
| `community` | Widely used, not published by any vendor. Useful, but never a defect on its own. | No —a note |
| `judgment` | This skill's opinion. Say so in the finding. | No —a note |

A finding that cites a `community` or `judgment` number must be tagged Low unless it also breaks a
tagged number. Never present a `community` value as an Apple requirement.

## The blocking numbers

These four tables do the most work in a review. If you check nothing else, check these.

### Type size floor

`apple-hig` —`hig/typography.md —Specifications` and `hig/accessibility.md —Text size`

| Platform | Default | Minimum |
| --- | --- | --- |
| iOS, iPadOS | 17 pt | 11 pt |
| macOS | 13 pt | 10 pt |

Body text below the minimum is **Critical**. Body text below the default is High, not Critical —the default is what a designer should reach for, the minimum is what ships at all.

### Contrast

`apple-hig` —`hig/accessibility.md —Color and effects`, [Apple Accessibility Inspector guidance](https://developer.apple.com/design/human-interface-guidelines/accessibility#Color-and-effects)

| Text size | Weight | Minimum ratio |
| --- | --- | --- |
| Up to 17 pt | All | 4.5:1 |
| 18 pt and above | All | 3:1 |
| Any size | Bold | 3:1 |

[WCAG 2.2 SC 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum) and its [large-scale text definition](https://www.w3.org/TR/WCAG22/#dfn-large-scale) separately define large-scale roman text as at least 18 pt, or 14 pt bold. Select the web pack to use that definition instead of the Apple bold exception; otherwise body text needs 4.5:1. Measure the actual delivered size for other scripts.

Compute it, don't estimate it:

```bash
node scripts/contrast.mjs "#999999" "#ffffff"
node scripts/contrast.mjs "#595959" "#ffffff" --size 17 --weight regular
```

WCAG 2.2 SC 1.4.11 (non-text contrast) adds a 3:1 floor for control boundaries, focus rings,
icons that carry meaning, and the visual edge of an input. `wcag` —grade it, and note that Apple
does not restate it.

### Hit region

`apple-hig` —`hig/accessibility.md —Controls`, `hig/buttons.md —Best practices`

| Platform | Default | Minimum |
| --- | --- | --- |
| iOS, iPadOS | 44 × 44 pt | 28 × 28 pt |
| macOS | 28 × 28 pt | 20 × 20 pt |

A control under the minimum is **Critical**. A control at the minimum but with no spacing to its
neighbour is High. Apple's wording on spacing is "enough space around a button so that people can
visually distinguish it from surrounding components"; spacing matters as much as size.

### Layout adaptation

`apple-hig` —`hig/layout.md —Size classes`

- Two size classes per axis: *compact* and *regular*. The system sets them from device type, window
  configuration, and multitasking state —not from orientation alone.
- "Determine layout based on size classes, not device type or orientation." Layout keyed to a device
  model or to `portrait`/`landscape` is the flag.
- "Keep functionality the same as size classes change." A feature that disappears on a narrow
  width is the flag, not a smaller version of the same feature.

## The type scales

`apple-hig` —`hig/typography.md —Specifications`. Reproduced so a review can name the right style
instead of guessing a size.

### iOS, iPadOS —Large (default)

The default Dynamic Type sizes. Use these as the reference; other steps scale from them.

| Style | Weight | Size | Leading | Emphasized |
| --- | --- | --- | --- | --- |
| Large Title | Regular | 34 | 41 | Bold |
| Title 1 | Regular | 28 | 34 | Bold |
| Title 2 | Regular | 22 | 28 | Bold |
| Title 3 | Regular | 20 | 25 | Semibold |
| Headline | Semibold | 17 | 22 | Semibold |
| Body | Regular | 17 | 22 | Semibold |
| Callout | Regular | 16 | 21 | Semibold |
| Subhead | Regular | 15 | 20 | Semibold |
| Footnote | Regular | 13 | 18 | Semibold |
| Caption 1 | Regular | 12 | 16 | Semibold |
| Caption 2 | Regular | 11 | 13 | Semibold |

### iOS, iPadOS —the other standard steps

Body size per step, for checking that a layout survives text scaling:

| Step | Body | Caption 2 | Large Title |
| --- | --- | --- | --- |
| xSmall | 14 | 11 | 31 |
| Small | 15 | 11 | 32 |
| Medium | 16 | 11 | 33 |
| **Large (default)** | **17** | **11** | **34** |
| xLarge | 19 | 13 | 36 |
| xxLarge | 21 | 15 | 38 |
| xxxLarge | 23 | 17 | 40 |

Above xxxLarge, Apple defines five accessibility steps (AX1--X5) that grow to roughly 53 pt Body.
Full tables: `hig/typography.md —iOS, iPadOS larger accessibility type sizes`.

### macOS —built-in text styles

| Style | Weight | Size | Line height | Emphasized |
| --- | --- | --- | --- | --- |
| Large Title | Regular | 26 | 32 | Bold |
| Title 1 | Regular | 22 | 26 | Bold |
| Title 2 | Regular | 17 | 22 | Bold |
| Title 3 | Regular | 15 | 20 | Semibold |
| Headline | Bold | 13 | 16 | Heavy |
| Body | Regular | 13 | 16 | Semibold |
| Callout | Regular | 12 | 15 | Semibold |
| Subheadline | Regular | 11 | 14 | Semibold |
| Footnote | Regular | 10 | 13 | Semibold |
| Caption 1 | Regular | 10 | 13 | Medium |
| Caption 2 | Medium | 10 | 13 | Semibold |

Note the trap: iOS Body is 17 pt and macOS Body is 13 pt. A reviewer who carries one platform's
numbers onto the other produces findings a developer will correctly ignore.

### Translating to other stacks

`community` —Apple publishes points, not pixels or `rem`. Each stack has its own floor.

| Apple | Flutter | React Native | CSS / Electron / Tauri | Compose (M3) |
| --- | --- | --- | --- | --- |
| 17 pt body | 17 sp | `fontSize: 17` | `1.0625rem` (17px base) | `bodyLarge` 16sp |
| 11 pt minimum | 11 sp | 11 | `0.6875rem` | `labelSmall` 11sp |
| 44 pt target | 48 dp (Material) | 44 | 44px | 48 dp (Material) |
| 4.5:1 | same | same | same | same |

Material's own floor is 48 dp, above Apple's 44 pt. When one codebase serves both, 48 dp satisfies
both; say which floor you graded against.

## Motion

`apple-hig` —`hig/motion.md`

Apple publishes **no** durations, easings, or spring parameters for app UI. What it does say, and
what a review can therefore grade:

- "Add motion purposefully, supporting the experience without overshadowing it."
- "Make motion optional" —never the only carrier of meaning.
- "Aim for brevity and precision in feedback animations."
- "In apps, generally avoid adding motion to UI interactions that occur frequently."
- "Let people cancel motion."

`community` —practitioner defaults, never a defect on their own. Quote them as a starting point
and say so:

| Interaction | Common value |
| --- | --- |
| Press / hover feedback | 100—50 ms |
| Small element transition | 200—50 ms |
| Full-screen or sheet transition | 300—00 ms |
| Default easing | ease-out for entering, ease-in for leaving |
| Spring (iOS-like) | response 0.35—.5, damping 0.8—.9 |

If a reviewer needs a duration Apple actually publishes, the answer is: Apple doesn't, so measure
the build instead of citing a number.

## Color

`apple-hig` —`hig/color.md`, `hig/dark-mode.md`

Apple publishes **no hex values**, on purpose: "Avoid hard-coding system color values in your app.
Documented color values are for your reference during the app design process. The actual color
values may fluctuate from release to release." Any skill, blog, or token file that hands you
`systemBlue = #007AFF` is quoting a snapshot Apple has already changed.

So grade color by behaviour, not by hex:

- Semantic roles, not literals. Special-casing `#007AFF` where the platform offers a named accent
  color is the flag.
- Light, dark, and increased contrast all considered.
- "Apply color sparingly to the Liquid Glass material, and to symbols or text on the material."
- Brand color reserved for primary actions, status, and the content layer (`hig/branding.md`).

When you do need actual hex, it is because the design supplied it. Then run `contrast.mjs` on it
and grade the ratio, not the value.

### Materials and Liquid Glass

`apple-hig` —`hig/liquid-glass.md` (curated), `hig/materials.md`

| Layer | What lives there | Material |
| --- | --- | --- |
| Content | Text, images, lists, media, app background | Standard materials only |
| Functional | Tab bars, toolbars, sidebars, nav bars, sheets, popovers, alerts | Liquid Glass |

Two variants: **regular** (blurs and adjusts luminosity; the default, required for anything with a
lot of text) and **clear** (highly translucent; only over visually rich media, with a ~35% dark
dimming layer considered when that media is bright —the one number Apple publishes for the
material).

Seven-point checklist lives in `hig/liquid-glass.md —Review checklist`. Run it in full for any
finding tagged glass.

## What Apple deliberately leaves open

Knowing these are missing stops you inventing them:

| Not published | What to do instead |
| --- | --- |
| System color hex values | Grade semantics and behaviour; measure if the design supplied values |
| Motion durations and curves | Grade purpose, optionality, brevity, cancellability; measure the build |
| Spacing scale, grid, or margin constants | Grade consistency and hierarchy, not a magic number |
| Corner radii | Grade consistency across a screen, and against the family the platform uses |
| Elevation/shadow values | Grade whether depth encodes hierarchy, and whether dark mode still reads |
| Icon optical sizes outside SF Symbols | Grade weight-matching against adjacent text |
| A numeric "accessibility score" | Report findings by severity and count; there is no Apple score |

If a reviewer wants to flag one of these, it is `judgment`, tagged Low, and phrased as a
recommendation rather than a violation.
