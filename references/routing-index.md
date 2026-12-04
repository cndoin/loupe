# Routing index

> Hand-written companion to `SKILL.md`. **Generated lists, not guidance.** Nothing here tells you
> what a rule is; it tells you which file to open before you write a finding. Regenerate the page
> names with `node scripts/validate.mjs --routes --fix-check` and confirm it reports no drift after
> you run the pull script.

The point of this file is context budget. A design review that loads the whole corpus costs more
than it returns, and a review that loads nothing invents guidelines. Load the tiers in order and
stop when the screens in front of you are covered.

## Tier 1 —always load

Every review, every platform. Nine files.

| File | Why it is unconditional |
| --- | --- |
| `hig/design-principles.md` | The eight principles are the first filter; a screen that breaks one has a bigger problem than any single guideline |
| `hig/accessibility.md` | Blocking failures, with the numbers |
| `hig/typography.md` | Type scale, size floor, Dynamic Type |
| `hig/color.md` | Semantic roles, contrast, appearance |
| `hig/layout.md` | Size classes, adaptation, hierarchy |
| `hig/writing.md` | Every label on screen is copy |
| `hig/dark-mode.md` | Both appearances or the review is incomplete |
| `hig/icons.md` | One icon language, weight-matched |
| `references/design-tokens.md` | The graded numbers and what Apple leaves open |

## Tier 2 —the spec pack

Load exactly one, and say which. This is the single decision that changes everything downstream:
which platform's conventions are binding.

| Spec pack | Load | When |
| --- | --- | --- |
| **Apple mobile** | `hig/designing-for-ios.md`, `hig/designing-for-ipados.md` | iPhone, iPad, or a framework targeting them |
| **Apple desktop** | `hig/designing-for-macos.md` | Mac, or Electron/Tauri shipping a Mac build |
| **Apple tablet-desktop** | both of the above | iPad app with a Mac Catalyst or desktop build |
| **Apple games** | `hig/designing-for-games.md` | Game, or anything controller-first |
| **Apple two-display** | `hig/designing-for-iphone-duo.md` | Folding iPhone work, or any app that must survive a fold |
| **Apple spatial** | `hig/designing-for-iphone-duo.md` then `hig/windows.md` | Resizable-window and multi-pose work |
| **Material 3** | `specs/material-3.md` | Android, Compose, or a Flutter app following Material |
| **Fluent** | `specs/fluent.md` | Windows desktop, WinUI, WPF, or an Electron app targeting Windows |
| **Web / no vendor spec** | `specs/web-baseline.md` | Web app, or a stack with no vendor HIG |
| **Cross-stack translation** | `references/cross-platform.md` | Anything not SwiftUI, UIKit, or AppKit |

When an app ships on both iOS and Android from one codebase, Apple's conventions are not binding on
the Android build. Name the per-component decision: tab bar follows each platform, sheets follow
each platform, or one shared design was chosen on purpose. Mixed by accident is a finding; mixed on
purpose is not.

`specs/` files carry `platform` provenance. Their numbers grade the build, but never as "Apple
says", and they never override a Tier 1 file for an Apple-platform build.

## Tier 3 —load by what is on screen

Match against the artifact in front of you. Load every row that applies, once each.

| On screen | Load |
| --- | --- |
| Tabs, sidebar, split view, back navigation | `hig/tab-bars.md`, `hig/sidebars.md`, `hig/split-views.md`, `hig/toolbars.md` |
| Buttons, menus, actions | `hig/buttons.md`, `hig/menus.md`, `hig/context-menus.md`, `hig/pop-up-buttons.md`, `hig/pull-down-buttons.md` |
| Sheets, dialogs, popovers, alerts | `hig/modality.md`, `hig/sheets.md`, `hig/alerts.md`, `hig/action-sheets.md`, `hig/popovers.md` |
| Forms, text entry, pickers | `hig/entering-data.md`, `hig/text-fields.md`, `hig/pickers.md`, `hig/toggles.md`, `hig/virtual-keyboards.md` |
| Lists, tables, collections, cards | `hig/lists-and-tables.md`, `hig/collections.md`, `hig/labels.md`, `hig/scroll-views.md` |
| Search | `hig/searching.md`, `hig/search-fields.md` |
| Glass, blur, translucent bars | `hig/liquid-glass.md`, `hig/materials.md` |
| Icons, symbols, app icon | `hig/sf-symbols.md`, `hig/app-icons.md`, `hig/images.md` |
| Motion, transitions, haptics | `hig/motion.md`, `hig/playing-haptics.md` |
| Loading, progress, errors, empty states | `hig/loading.md`, `hig/feedback.md`, `hig/progress-indicators.md` |
| First run, sign-in, permissions | `hig/onboarding.md`, `hig/launching.md`, `hig/managing-accounts.md`, `hig/privacy.md`, `hig/sign-in-with-apple.md` |
| Settings | `hig/settings.md` |
| Windows, menu bar, keyboard, pointer | `hig/windows.md`, `hig/the-menu-bar.md`, `hig/keyboards.md`, `hig/pointing-devices.md`, `hig/focus-and-selection.md` |
| Notifications, widgets, Live Activities | `hig/notifications.md`, `hig/managing-notifications.md`, `hig/widgets.md`, `hig/live-activities.md` |
| Charts and data display | `hig/charting-data.md`, `hig/charts.md` |
| Checkout, payment options | `hig/apple-pay.md`, `hig/apple-in-app-purchase.md`, `hig/buttons.md` |
| AI features | `hig/generative-ai.md`, `hig/machine-learning.md` |
| Brand expression | `hig/branding.md`, `hig/inclusion.md` |
| Two displays, a fold, side bars | `hig/designing-for-iphone-duo.md`, `hig/split-views.md`, `hig/tab-bars.md`, `hig/toolbars.md` |
| Drag, drop, reorder | `hig/drag-and-drop.md` |
| Undo, edit, destructive recovery | `hig/undo-and-redo.md`, `hig/edit-menus.md` |
| Files and documents | `hig/file-management.md` |
| Ratings, reviews, sharing | `hig/ratings-and-reviews.md`, `hig/collaboration-and-sharing.md` |
| Media playback | `hig/playing-audio.md`, `hig/playing-video.md`, `hig/live-viewing-apps.md` |
| Drawing, handwriting, stylus | `hig/apple-pencil-and-scribble.md`, `hig/gestures.md` |
| Maps, location | `hig/maps.md` |
| Right-to-left, localization | `hig/right-to-left.md` |
| Accessibility deep dive | `hig/voiceover.md`, `hig/inclusion.md` |

## Tier 4 —on direct mention only

Niche pages. Load one only when the artifact names it or the user asks about it. Never expand from
these.

`hig/activity-views.md` · `hig/app-clips.md` · `hig/app-shortcuts.md` · `hig/airplay.md` ·
`hig/augmented-reality.md` · `hig/boxes.md` · `hig/color-wells.md` · `hig/column-views.md` ·
`hig/combo-boxes.md` · `hig/controls.md` · `hig/disclosure-controls.md` · `hig/dock-menus.md` ·
`hig/game-controls.md` · `hig/gauges.md` · `hig/gestures.md` · `hig/going-full-screen.md` ·
`hig/gyro-and-accelerometer.md` · `hig/home-screen-quick-actions.md` · `hig/icloud.md` ·
`hig/image-views.md` · `hig/image-wells.md` · `hig/multitasking.md` · `hig/nfc.md` ·
`hig/offering-help.md` · `hig/outline-views.md` · `hig/page-controls.md` · `hig/panels.md` ·
`hig/path-controls.md` · `hig/printing.md` · `hig/rating-indicators.md` · `hig/segmented-controls.md` ·
`hig/siri.md` · `hig/sliders.md` · `hig/snippets.md` · `hig/status-bars.md` · `hig/steppers.md` ·
`hig/tab-views.md` · `hig/text-views.md` · `hig/token-fields.md` · `hig/web-views.md`

## Keyword shortcuts

For a fast first cut when the artifact is a whole app and Tier 3 is ambiguous. Match whole words
only; `AR` does not match "tab bar" and `AI` does not match "explain".

| The user says | Start with |
| --- | --- |
| tab, sidebar, navigation, nav, breadcrumb, hierarchy | `tab-bars`, `sidebars`, `split-views`, `path-controls` |
| modal, sheet, dialog, popup, alert, toast, banner | `modality`, `sheets`, `alerts`, `action-sheets` |
| form, input, field, keyboard, picker, dropdown, toggle | `entering-data`, `text-fields`, `pickers`, `toggles` |
| glass, blur, frosted, translucent, vibrancy, material | `liquid-glass`, `materials` |
| dark mode, light mode, appearance, theme, tint | `dark-mode`, `color` |
| animation, transition, spring, easing, haptic, haptics | `motion`, `playing-haptics` |
| loading, skeleton, spinner, progress, empty state, error | `loading`, `progress-indicators`, `feedback` |
| onboarding, paywall, permission, sign-in, login, consent | `onboarding`, `managing-accounts`, `privacy` |
| checkout, payment, pay, purchase, wallet | `apple-pay`, `apple-in-app-purchase` |
| chart, graph, dashboard, analytics, data viz | `charts`, `charting-data` |
| widget, live activity, notification, badge, glanceable | `widgets`, `live-activities`, `notifications` |
| AI, LLM, generative, model, prompt, suggestion | `generative-ai`, `machine-learning` |
| font, type, typeface, size, weight, dynamic type | `typography` |
| color, palette, contrast, accent, semantic | `color`, `design-tokens` |
| icon, symbol, glyph, logo, app icon | `icons`, `sf-symbols`, `app-icons` |
| RTL, right-to-left, Arabic, Hebrew, localization | `right-to-left`, `writing` |
| copy, label, wording, microcopy, error message | `writing` |
| fold, duo, two displays, dual screen, resize | `designing-for-iphone-duo`, `layout` |

## Loading rule

1. Tier 1 always —9 files.
2. Tier 2 exactly one spec pack, named in the review header.
3. Tier 3 every row the artifact matches —usually 3 to 6 files.
4. Tier 4 only on a direct name.

A typical review is 14 to 18 files. If you are past 20, you are reading the corpus instead of the
design; cut to the rows that changed a finding. Never load all 123.

State the load set at the top of the report. It makes the review reproducible and shows the user
what a narrower review would have missed.
