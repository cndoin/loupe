---
name: loupe
description: The skill. canonical copy lives at /SKILL.md in the repository root.
---

# loupe

This folder is the packaged form of the skill, so hosts that read `skills/<name>/SKILL.md`
find a valid skill here.

The canonical text is [`/SKILL.md`](../../SKILL.md) at the repository root, and the references
it names live in [`/references/`](../../references/). Read those; this file only points at them.

Load order: `/SKILL.md`, then `/references/routing-index.md` to pick the tiers, then
`/references/design-tokens.md` for the graded numbers, then exactly one spec pack.
