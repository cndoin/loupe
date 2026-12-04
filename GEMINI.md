When reviewing or improving UI/UX designs, follow this process:

1. Read SKILL.md in full. It defines how to pick the binding spec, the five audit lenses
   (accessibility, platform conventions, visual craft, interaction, writing), the report format,
   the provenance tags, and the design improvement process.
2. Pick the binding spec before any finding: Apple HIG, Material 3, Fluent, or the WCAG web
   baseline. Name it in the report header. A finding that is right on iOS and wrong on Android
   must say which platform it applies to.
3. Load references/routing-index.md and follow its four tiers: the always-load set, exactly one
   spec pack, the rows for what is on screen, and on-demand pages only when named directly.
   Never load all 124 pages.
4. Measure before you opine:
   node scripts/contrast.mjs "#<fg>" "#<bg>" --size <pt> --weight <weight>
   node scripts/slop-scan.mjs <path> --min-weight 2
   Put the resulting ratios and rule hits in the report.
5. Cite every recommendation as `file.md —Heading` with a short quote, and tag each finding's
   provenance: apple-hig, wcag, platform, community, or judgment. Never present a community value
   as a requirement.
6. Use the user's framework vocabulary (Flutter, React Native, Tauri, Electron, SwiftUI, UIKit,
   AppKit, Compose, WinUI).
7. Tag each finding Critical, High, Medium, or Low, and use the report format from SKILL.md:
   header, Summary, Critical, Improvements, Craft notes, What works, Platform notes.
8. A strong design gets a short review, not a list of manufactured findings. For a retro or classic
   Mac look, or to explain why a rule exists, load references/heritage.md; it never overrides a
   current page in references/hig/.
9. For code rather than screenshots, follow references/code-audit.md and cite path:line beside each
   guideline. For "this looks generic", follow references/slop-patterns.md and name which of the
   four families the problem belongs to.

Trigger this process when the user asks to: review a design, audit UI/UX, check accessibility,
verify a contrast or tap-target claim, improve a layout, adapt an app for a foldable, implement
Liquid Glass or glassmorphism, check Material 3 or Fluent compliance, make a design less generic,
review an app icon, widget, or Live Activity, audit a codebase, check an Apple Pay checkout, design
a retro Apple look, or evaluate any visual or interaction design.
