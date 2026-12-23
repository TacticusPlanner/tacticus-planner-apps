## Why

A player with two Xenos Ascension goals and 32 Mythic orbs saw a plain "25" on the first one and "32/40" on the second (REQ-323, apps#1146), and read the second as wrong: the first needs 25 of those orbs. The first goal was paused. A paused goal is outside the plan and keeps no stock, which is intended, but nothing on the card said so, and its orbs didn't even show how many are owned.

## What Changes

- **A paused Ascension goal shows its orbs as owned/needed** against the full stock, as paused Ability goals already do with their badges.
- **A paused goal that shows owned stock says it isn't set aside**, so active goals can use it, on the card and in the table.

Paused goals still reserve nothing: the plan's numbers don't change.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-remaining-resources`: a paused goal's orbs, and the note under its owned/needed chips.

## Impact

- `apps/web/src/fsd/features/goal-planning`: `standaloneOrbs`, the overview metrics.
- `apps/web/src/fsd/pages/goals`: `UnreservedStockNote` on goal cards and table rows.
- One new text in four languages. No API change.
