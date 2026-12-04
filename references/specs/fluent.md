# Windows Fluent

> Hand-written companion to `SKILL.md`. Load when the build is Windows desktop: WinUI 3, UWP, WPF
> with modern theming, or an Electron/Tauri app targeting Windows. Everything here is `platform`
> provenance.
>
> This is the largest genuine gap in the agent-skill ecosystem. Apple's HIG has a dozen agent
> skills; Material 3 has several; Fluent has close to none, so most Windows review advice an agent
> gives is either Apple conventions wearing a Windows coat or web conventions that ignore the shell.
> Treat this file as a starting point that says where the gaps in your own knowledge are, not as an
> authority quoting Microsoft.

## What makes Windows a different review

Three things, and getting them wrong is what makes a Windows build feel transplanted:

1. **The window is the app.** Multi-window, snapping, resize-from-any-edge, and the fact that a
   window's size is entirely user-controlled are not edge cases. A layout that only works at one
   size is broken, not merely unpolished.
2. **The shell is shared.** Title bar, acrylic, the app icon in the taskbar, jump lists, the system
   accent color, light/dark/auto, high contrast. An app that repaints all of it to look consistent
   has made itself inconsistent with the desktop.
3. **Keyboard and pointer are first-class, not fallbacks.** Tab order, access keys, accelerators,
   right-click context menus, hover, and a focus rectangle are baseline, not enhancements.

## Type

Fluent uses **Segoe UI Variable** on Windows 11, with the older **Segoe UI** as the fallback. Type
ramps are expressed as styles, not fixed pixel values, and each style pairs a size with a line
height and a weight.

| Style | Reference size / line height | Typical use |
| --- | --- | --- |
| Caption | 12 / 16 | Metadata, timestamps |
| Body | 14 / 20 | Default body and controls |
| Body Strong | 14 / 20 | Emphasis inside body |
| Subtitle | 20 / 28 | Section headers |
| Title | 28 / 36 | Page titles |
| Title Large | 40 / 52 | Marketing and empty-state headlines |
| Display | 68 / 92 | Hero, rarely in an app |

How to grade it:

- Body at 14 px on Windows is normal; the same 14 px on iOS would be below the 17 pt default. Do not
  carry Apple's floor across.
- Segoe UI Variable's optical sizes are automatic (Small / Text / Display). A build that pins one
  size for all text has skipped the feature and will look worse at both ends.
- Text scaling follows the Windows "Text size" slider and the accessibility "Make text bigger"
  setting. A WinUI build should inherit it; a web renderer inside an app often does not.
- A custom brand face is valid on display text. Using it for body and controls is the finding.

## Color and material

Fluent's material family, by role:

| Material | Where it belongs | Where it does not |
| --- | --- | --- |
| **Mica** | The window background, the long-lived surface behind everything | Content cards, list rows, anything that scrolls |
| **Mica Alt** | Tabbed windows, where the tab strip needs to read against the backdrop | Full-window backgrounds |
| **Acrylic** | Transient, flyout surfaces: menus, context menus, flyouts, tooltips | The main window, or content regions |
| **Acrylic (in-app)** | A small floating layer inside content, used sparingly | Repeated across many surfaces |

Rules to grade:

- Mica is not a texture you paint; it is the window backdrop showing the desktop through a tint.
  A screenshot-only review cannot verify it —say so rather than guessing.
- **Contrast with the desktop.** A translucent surface must stay legible over any wallpaper. That is
  why Acrylic only appears on transient surfaces: they are small enough to keep a scrim, and they
  are short-lived.
- The **system accent color** drives toggles, focus, selection, and hyperlinks by default. A build
  that ships a fixed accent and ignores the user's choice is High. A brand-driven app may pin
  primary actions —say which was chosen.
- Theme follows **light / dark / use system setting**. An app-level theme switch that overrides the
  system is the same finding as an iOS app's own appearance toggle.

### The three appearances, not two

Windows reviews must check a third state that Apple and Material app reviews usually can skip:

- **High contrast.** The user picks a named scheme and the system replaces the palette wholesale.
  Any hard-coded color, custom-drawn focus ring, or image-based icon that carries meaning breaks
  here. Apps should use the system brushes so High contrast swaps them automatically. This is
  blocking, and it is the Windows equivalent of Apple's Increase Contrast —but more severe, because
  people who turn it on usually cannot use the app without it.
- **Transparency effects off.** A performance and preference setting that removes Mica and Acrylic
  entirely. A layout that depends on a translucent backdrop for contrast collapses. Check that the
  fallback is an opaque brush, not white.
- **Animation effects off.** Removes transitions. Same rule as Reduce Motion.

## Layout, sizing, and targets

- **Minimum window size** is a real constraint. Windows apps commonly set one; a layout that
  reflows sensibly down to 320 effective pixels wide, and a window that refuses to shrink below a
  sane floor, are both correct. A layout that clips below its floor is Critical.
- **Snap layouts and Snap Assist.** The window must be usable at 1/3, 1/2, and 2/3 width, and in a
  tall narrow snap. A layout that only works full-screen is the flag.
- **Title bar options**: default, extended title bar into the app's content, or a custom title bar.
  Whichever is chosen, the system caption buttons must keep their size, position, behaviour, and
  hover states. A hand-drawn close button is a finding —same severity as a hand-drawn Apple Pay
  button in an Apple review.
- **Density.** Windows defaults to a comfortable density; a build may offer compact. Reference row
  heights are around 32 px comfortable and 24—8 px compact.
- **Hit targets**: Microsoft's guidance for touch is 40 × 40 effective pixels with at least 8 px
  spacing; for pointer, smaller is acceptable because precision is high. A 20 px pointer target
  with no spacing is High, not Critical; a 20 px touch target is Critical.
- **Effective pixels** already include the display scale. Specify UI in effective pixels; a build
  that hard-codes device pixels breaks at 125%, 150%, and 200% scaling, which is the common case on
  Windows laptops.

## Keyboard, pointer, focus

This is where Windows reviews earn their keep, and where agents most often say nothing.

- **Tab order** follows visual reading order. Every interactive element is reachable, and nothing
  invisible is in the tab ring.
- **Focus is always visible.** Windows draws a focus rectangle; a build that sets
  `FocusVisualPrimaryThickness` to zero or removes the outline to "clean it up" has broken keyboard
  use. Critical.
- **Access keys** (Alt + underlined letter) on primary commands in menus and dialogs.
- **Accelerators** use the Windows conventions: Ctrl for commands, Alt for menu access, F-keys for
  app-level actions where they do not collide with the system.
- **Right-click context menu** on any list, tree, canvas, or text surface, offering the actions the
  selection supports. Missing on a data surface is High.
- **Hover states** on everything clickable. Hover is not decoration on Windows; it is how a pointer
  user confirms what is interactive.
- **Menus** open on the pointer's monitor, not the primary display. Multi-monitor is standard.

## Motion

Fluent publishes connection, transition, and content-animation patterns rather than one duration
table. What to grade:

- Transitions are connected: an object that opens a detail view visually relates to where it came
  from.
- Nothing blocks input while animating.
- Animations respect "Animation effects" being off, and become instant rather than janky.
- Duration scales with distance travelled; a fixed duration for every transition is Low.

## What a Windows review should say when it cannot verify

Fluent behaviour depends on the OS, the display scale, the theme, and the wallpaper. A screenshot
review cannot confirm Mica, High contrast behaviour, multi-monitor menu placement, or snap layouts.
Say that explicitly, and list what to check on a real machine. A limit is not a finding.

## Review prompts specific to Fluent

- Is the window resizable, snapped, and legible at one-third width?
- Does the app follow light / dark / system, or override the user?
- Does it survive High contrast with the system brushes intact?
- Are the caption buttons the system's, in the system's position?
- Is Mica on the window, Acrylic on transient surfaces, and nothing in between?
- Is focus always visible, and is the whole app reachable by keyboard alone?
- Does right-click do something useful on every data surface?
- Does the system accent color reach toggles, selection, and focus?
