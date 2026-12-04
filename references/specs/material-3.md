# Material 3

> Hand-written companion to `SKILL.md`. Load when the build is Android, Jetpack Compose, or a
> Flutter app following Material. Everything here is `platform` provenance: it grades an Android
> build, it is never quoted as Apple's requirement, and it never overrides a Tier 1 Apple page for
> an Apple-platform build.
>
> Google revises Material 3 more often than Apple revises the HIG, and 2025's M3 Expressive changed
> the shape scale, added spring motion, and revised several components. Treat the values below as
> reference points and confirm anything load-bearing against the current spec at m3.material.io
> before you file it as a defect.

## The one decision

Material is a *system*, not a style. The system is expressed as tokens, and a Material build that
hard-codes what a token should provide is off-spec even when it looks fine. So the first question in
a Material review is not "does it look Material" but "is it driven by tokens".

Flag as High, before any visual finding:

- Literal colors where a color role belongs.
- Literal type sizes where a type scale token belongs.
- A hand-built bottom bar where `NavigationBar` belongs, or a hand-built rail where `NavigationRail`
  belongs.
- A custom shape on a control the shape scale already covers.

## Color roles

Material 3 replaced the M2 palette slots with **roles**: a hue plus a promise about where it is used.
The pairing is the rule —every role has a partner that is guaranteed legible on it.

| Group | Roles | The rule |
| --- | --- | --- |
| Primary | `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer` | The highest-emphasis action. Usually one per screen |
| Secondary | `secondary`, `onSecondary`, `secondaryContainer`, `onSecondaryContainer` | Less prominent actions, filter chips |
| Tertiary | `tertiary`, `onTertiary`, `tertiaryContainer`, `onTertiaryContainer` | Accent that balances primary and secondary |
| Error | `error`, `onError`, `errorContainer`, `onErrorContainer` | Destructive and invalid states |
| Surface | `surface`, `onSurface`, `onSurfaceVariant`, `surfaceContainerLowest`-->surfaceContainerHighest`, `surfaceDim`, `surfaceBright` | Backgrounds, by elevation tier |
| Outline | `outline`, `outlineVariant` | Boundaries that carry meaning vs. decorative dividers |
| Inverse | `inverseSurface`, `inverseOnSurface`, `inversePrimary` | Snackbars and other surfaces that invert the page |

How to grade it:

- `on*` on its matching role, not chosen by eye. `onSurfaceVariant` for secondary text is the
  correct move; `onSurface` at 60% opacity is not.
- **Dynamic color** (Material You) derives the whole scheme from one seed. A build that ships a
  fixed palette and calls it dynamic is the flag. A build that intentionally pins brand colors is a
  choice —say so and check that the pinned set still defines every role.
- Contrast still applies. Material's roles are designed to clear 4.5:1 for body text, but a
  `primaryContainer` used as a body-text background needs measuring, not assuming.

## Type scale

Fifteen styles in five groups of three. Sizes below are the reference baseline; leading is the
second number.

| Style | Size / line height | Typical use |
| --- | --- | --- |
| `displayLarge` | 57 / 64 | Hero numbers, marketing moments |
| `displayMedium` | 45 / 52 | |
| `displaySmall` | 36 / 44 | |
| `headlineLarge` | 32 / 40 | Screen titles on large surfaces |
| `headlineMedium` | 28 / 36 | |
| `headlineSmall` | 24 / 32 | |
| `titleLarge` | 22 / 28 | Top app bar title |
| `titleMedium` | 16 / 24 | List section headers |
| `titleSmall` | 14 / 20 | |
| `bodyLarge` | 16 / 24 | Default body |
| `bodyMedium` | 14 / 20 | Dense body, list secondary lines |
| `bodySmall` | 12 / 16 | |
| `labelLarge` | 14 / 20 | Buttons |
| `labelMedium` | 12 / 16 | |
| `labelSmall` | 11 / 16 | Captions, overlines |

Grade it:

- A size on screen that is not on the scale is the flag, unless the user pinned it.
- Roboto is the reference face; M3 Expressive introduced a variable Roboto Flex family. A build
  using the platform default and one using a pinned custom face are both valid —inconsistent use
  of both across one app is not.
- Text scaling: Android's font scale must drive the layout. Fixed-height rows that clip at 200%
  font scale are Critical, the same as an iOS build that clips at AX5.

## Shape

| Token | Radius | Use |
| --- | --- | --- |
| `none` | 0 | Full-bleed surfaces, sheets flush to an edge |
| `extraSmall` | 4 | Chips at compact density, small inputs |
| `small` | 8 | Cards, menus, text fields |
| `medium` | 12 | FAB, dialogs, larger cards |
| `large` | 16 | Bottom sheets, nav drawer items |
| `extraLarge` | 28 | Modal sheets, large containers |
| `full` | fully rounded | Buttons, switches, pills, badges |

M3 Expressive widened this scale with more expressive corner treatments on hero components. A radius
that appears nowhere on the scale and serves no hierarchy purpose is a finding; a deliberate
expressive shape on one signature component is not.

## Layout and navigation

Window size classes drive navigation. This is the Material equivalent of Apple's size classes, and
the same principle applies: branch on available width, not on device model.

| Width class | Range | Navigation |
| --- | --- | --- |
| Compact | under 600 dp | `NavigationBar` at the bottom |
| Medium | 600—39 dp | `NavigationRail` |
| Expanded | 840—199 dp | `NavigationDrawer` (permanent) |
| Large / Extra-large | 1200 dp and up | Permanent drawer plus supporting pane |

- Touch target floor is **48 × 48 dp**, above Apple's 44 pt. One codebase serving both platforms
  should use 48 dp and satisfy both.
- Density matters: desktop-class Android (ChromeOS, tablets with a mouse) may use compact density,
  which shrinks controls while keeping the 48 dp target.
- `Scaffold` provides the insets and the app bar. A build that hand-rolls insets per screen is
  fighting the system.

## Elevation and state

- Elevation levels 0—, expressed as a tonal surface tint plus a shadow. In M3 the tone shift is the
  primary depth cue; a build that only uses drop shadows has not adopted the system.
- State layers: an overlay at a fixed opacity over the base color. Reference values are 8% hover,
  12% focus, 12% pressed, 16% dragged. A control with no visible pressed state is the finding, the
  exact percentage is not.

## Motion

M3 defines easing and duration tokens, and M3 Expressive added spring-based specs.

| Token family | Reference |
| --- | --- |
| `emphasized` easing | cubic-bezier(0.2, 0, 0, 1) —the signature curve |
| `standard` easing | cubic-bezier(0.2, 0, 0, 1) for entering, (0.4, 0, 1, 1) for exiting |
| `short` durations | 50—00 ms, for small components |
| `medium` durations | 250—00 ms, for larger surfaces |
| `long` durations | 450—00 ms, for full-screen transitions |

Grade purpose and tokens, not the exact millisecond. A transition with no duration token and an
arbitrary 237 ms is a Low finding about consistency, not a spec violation.

## The Apple-versus-Material collisions

When one codebase serves both, these are the places reviewers get it wrong by forcing one platform's
answer onto the other:

| Decision | Apple answer | Material answer | Resolution |
| --- | --- | --- | --- |
| Top-level nav | Tab bar at the bottom, converting to sidebar on tablet | Bottom `NavigationBar`, rail, then drawer by width | Follow each platform. Do not put a Material rail on iOS |
| Primary button | Tinted, prominent style, 1— per view | Filled button, `primary` role | Both cap high-emphasis actions; the number is what to grade |
| Screen title | Large title that collapses into the nav bar | `titleLarge` in a top app bar | Follow each platform's scroll behaviour |
| Back affordance | Swipe from the leading edge plus a chevron | System back gesture plus a back arrow | Do not remove either |
| Dialog | Sheet or alert, one at a time | `AlertDialog` with `primary`/`text` buttons | Both forbid stacked modals |
| Target floor | 44 pt | 48 dp | 48 dp satisfies both; say which you graded |
| Capitalization | Title Case for buttons and titles | Sentence case | Do not unify. Mixed conventions within one screen is the finding |

## Review prompts specific to Material

- Is every color a role, and every role paired with its `on*` partner?
- Does the type scale match the fifteen tokens, or has it drifted per screen?
- Does navigation change with width class, or is a bottom bar pinned at every size?
- Are state layers visible on press, hover, focus, and drag?
- Does dynamic color actually derive from a seed, and does every role survive the derivation?
- At 200% font scale, does anything clip or truncate into meaninglessness?
- Is the shape scale used to signal hierarchy, or is every corner 8 dp?
