## Why

A player pre-farming Adamantine III saw the same materials in the same wrong quantities for every character (REQ-322, apps#1148). Edit goal takes the whole stock off each goal's materials, so 7 owned gems count for all four goals that need them. Goals, Insights and Inventory share the stock in priority order, so the numbers never add up. Nothing in the list says that Adamantine III's materials are the planner's prediction either.

## What Changes

- **Edit goal shares the stock in priority order**, as the rest of the plan does, and says how many pieces go to goals ranked ahead. It follows the target, priority and links being edited.
- **Predicted materials say so** where they are listed: in Create goal, Edit goal and a goal's materials list.

Creation keeps counting the whole stock toward the new goal.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-edit-dialog`: how the estimate counts the stock.
- `predicted-progression`: predicted materials are explained where they are listed.

## Impact

- `apps/web/src/fsd/features/goal-planning`: `goalEditMaterials`, `upgradeNeedsBehind`, the goal cards' resource preview.
- `apps/web/src/fsd/pages/goals`: the materials dialog. `apps/web/src/fsd/shared/ui`: `UnconfirmedNote`.
- No new texts and no API change.
