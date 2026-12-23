## Why

Players asked for a list of all the materials one goal needs (REQ-331, apps#1151). Insights lists the materials of the whole plan, and a goal's card shows only its energy, books and gold, so nobody can see what a single goal still takes.

## What Changes

- **A Materials list for each goal.** "Materials" in a goal's "…" menu and on its card opens a read-only list of every upgrade material the goal needs, with what it holds, needs and misses, by rarity.
- **The stock is shared in priority order**, as in the rest of the plan, so two goals never count the same piece. A row says how many more pieces are in stock but go to goals ranked ahead.
- **Where to farm it.** A base material opens the material details Raids and Insights already show, under its row.

## Capabilities

### New Capabilities

- `goal-materials-list`: which goals have the list, what it shows and how it counts the stock.

### Modified Capabilities

## Impact

- `apps/web/src/fsd/features/goal-planning/model/insights`: per-goal upgrade needs in the plan run, `useGoalMaterials`.
- `apps/web/src/fsd/pages/goals`: the dialog, the menu item and the card button.
- Locales en/de/es/fr. No API change.
