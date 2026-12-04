# Web baseline

> Hand-written companion to `SKILL.md`. Load when the artifact is a web app, a web-based desktop
> app with no vendor spec, a landing page, or any stack where no platform HIG is binding.
>
> Provenance here is mixed on purpose: `wcag` numbers are gradeable and blocking; `community`
> numbers are reference points and never a defect on their own. Label which one you are using in
> every finding.

## What changes when there is no vendor HIG

Apple's HIG and Material answer a question a web app has not been told the answer to: *what should
this look like?* On the web there is no system component to inherit, so two things happen and both
are reviewable:

1. **The design must make its own decisions and keep them.** Consistency is the substitute for a
   platform convention. A web app is judged against itself: does the same action look the same in
   two places, does the type scale hold across screens, does the spacing rhythm survive.
2. **The browser and the OS still impose conventions** that are just as binding as a HIG: scroll
   behaviour, focus rings, form autofill, native select menus, back-button semantics, text
   selection, zoom, and the fact that a person can override every font and color you ship.

## The blocking floor (WCAG 2.2)

`wcag` —gradeable, blocking. This is the only part of a web review with hard numbers that the whole
industry agrees on.

| Criterion | Requirement | Notes |
| --- | --- | --- |
| 1.4.3 Contrast (Minimum) | 4.5:1 body text, 3:1 for large (18 pt / 24 px, or 14 pt / 18.66 px bold) | AA |
| 1.4.11 Non-text Contrast | 3:1 for control boundaries, focus indicators, and meaningful graphics | AA |
| 1.4.4 Resize Text | Text usable at 200% zoom without loss of content or function | AA |
| 1.4.10 Reflow | No horizontal scrolling at 320 CSS px width, or at 400% zoom | AA |
| 1.4.12 Text Spacing | No loss of content when line height 1.5, paragraph spacing 2×, letter spacing 0.12em, word spacing 0.16em | AA |
| 2.4.7 Focus Visible | Keyboard focus is always indicated | AA |
| 2.4.11 Focus Not Obscured | The focused element is not fully hidden by sticky headers or overlays | AA, new in 2.2 |
| 2.5.8 Target Size (Minimum) | 24 × 24 CSS px, or adequate spacing | AA, new in 2.2 |
| 1.3.1 Info and Relationships | Structure is in the markup, not only in the visual layout | A |
| 4.1.2 Name, Role, Value | Every custom control exposes name, role, state | A |
| 2.1.1 Keyboard | Everything works from the keyboard | A |
| 1.4.1 Use of Color | Color is never the only carrier of meaning | A |

Two notes that prevent wrong findings:

- **24 × 24 is the WCAG floor, not the design floor.** Apple's is 44 pt and Material's is 48 dp.
  A 28 px icon button passes 2.5.8 and still feels small on touch. Grade the criterion and the
  craft separately, and say which you did.
- **1.4.4 is about zoom, not about a fixed pixel size.** A layout using `rem` and a fluid container
  passes; a layout with `max-width: 1200px` and `font-size` in `px` may pass 1.4.4 and still fail
  1.4.10 at 320 px. Test both.

## Reduced motion, transparency, contrast preferences

The web finally has the media queries that make the accessibility answer cheap. Their absence is a
finding; their presence is a baseline:

```css
@media (prefers-reduced-motion: reduce)     { /* drop transforms, keep opacity; no parallax */ }
@media (prefers-reduced-transparency: reduce) { /* opaque fallback for backdrop-filter */ }
@media (prefers-contrast: more)             { /* stronger borders, no low-contrast greys */ }
@media (forced-colors: active)              { /* Windows High contrast: system colors only */ }
```

`forced-colors` is the one teams forget. It replaces the palette wholesale, exactly like the Windows
High contrast mode in `specs/fluent.md`. Anything drawn with an image, a gradient, or a box-shadow
to convey state disappears. A build with no `forced-colors` handling and a shadow-based focus ring is
High.

## Layout and type

`community` —reference points. Deviating is not automatically a defect, but a build with no system
at all is the real finding.

- **Spacing** on a 4 px or 8 px base. Values off the scale (13 px, 22 px, 37 px) are a smell that
  nothing was decided; state it as Low and ask for the scale.
- **Type scale** of 5 to 7 steps with a ratio between 1.125 and 1.333. More than 8 distinct sizes on
  one product usually means the scale is absent.
- **Measure** of 45 to 75 characters per line for body text. Over 90 is a readability finding.
- **Line height** 1.4 to 1.6 for body, 1.1 to 1.25 for display. Body text at 1.2 is cramped; display
  at 1.8 falls apart.
- **Breakpoints** chosen from where the content breaks, not from device names. `@media (max-width:
  768px)` is a device guess; a container query on the component is the modern answer.
- **Fluid type** with `clamp()` is now safe and often better than five breakpoints. Check that the
  minimum in the clamp is still readable, not 12 px.

## Interaction states

The web's most common gap is that only the default and hover states were designed. Every interactive
element needs, and a review should look for all six:

`default` · `hover` · `focus-visible` · `active` · `disabled` · `loading`

Plus, where relevant: `selected`, `invalid`, `read-only`, `dragging`, `drop-target`.

- `:focus-visible`, not `:focus`. Removing the outline without a replacement is Critical, and it is
  the single most common web accessibility defect.
- `:disabled` must not be the only way to learn why an action is unavailable. A disabled button with
  no explanation is High; the pattern is to keep it enabled and explain on click.
- Loading states belong on the control that started the work, not only on the page.

## Forms

- Every input has a real `<label>` bound with `for`/`id`. A placeholder is not a label.
- The correct `type`, `inputmode`, and `autocomplete` tokens so mobile keyboards and password
  managers work. `autocomplete="new-password"` on a signup form, `autocomplete="current-password"`
  on sign-in, `inputmode="numeric"` for codes.
- Errors are announced (`aria-live`, `aria-describedby`) and placed next to the field.
- Validation is on blur or submit, not on every keystroke.
- A `<form>` submits on Enter, and the browser's own validation is either used or deliberately
  replaced, not half-left in place.

## Semantics that screenshots cannot show

A web review that only looks at pixels misses what makes the app usable:

| Check | Fails when |
| --- | --- |
| Heading order | `h1` –?`h3`, or a heading used for size rather than structure |
| Landmarks | No `main`, `nav`, `header`, `footer`, or more than one `main` |
| Buttons vs. links | A `div` with `onclick`, or an `<a>` with no `href` acting as a button |
| Accessible names | An icon-only button with no `aria-label` |
| Live regions | A toast or async result that appears silently |
| Modal focus trap | Focus escapes to the page behind a dialog, or is never moved into it |
| Alt text | `alt=""` on a meaningful image, or `alt="image"` on any image |
| Tab order | A positive `tabindex` anywhere |

## Performance as design

A web review should say this once and mean it: **layout shift and a late web font are design
defects.** They are the web equivalent of a jarring transition.

- Reserve space for images and embeds (`width`/`height`, or `aspect-ratio`) so nothing jumps.
- Fonts load with `font-display: swap` and a metric-matched fallback (`size-adjust`) so the swap is
  not a visible reflow.
- Interactive controls measure at least 24 px, but on touch-first layouts treat 44 px as the real
  floor.

## What a web review should refuse to do

There is no vendor spec, so there is no authority to appeal to. That cuts both ways:

- Do not import Apple's platform conventions wholesale. A bottom tab bar on a desktop web app, or
  a swipe-from-edge back gesture, is not "correct HIG compliance" —it is a mobile app wearing the
  wrong clothes.
- Do not invent a WCAG criterion. If a point relies on taste, tag it Low and label it `judgment`.
- Do not grade a design against a trend. "This looks like every other SaaS landing page" is a craft
  observation from Lens 3, not a guideline violation, and it belongs in Craft notes.

## Review prompts specific to web

- Does every interactive element have all six states, and is `:focus-visible` never removed?
- At 320 px wide and at 400% zoom, does anything scroll sideways or overlap?
- Does the app survive `forced-colors` and `prefers-reduced-motion`?
- Is there a type scale and a spacing scale, or a pile of one-off values?
- Is every form field labelled, keyboard-reachable, and announced when invalid?
- Are icon-only buttons named for screen readers?
- Is the heading order a real outline?
- Does anything shift after first paint?
