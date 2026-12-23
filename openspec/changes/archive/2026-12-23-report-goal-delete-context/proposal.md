## Why

From Dec 15 to 23, 2026 players deleted 7,624 goals and completed none. The API's `goal_deleted` event can't say whether a deleted goal had been reached, nor whether it went alone or in a bulk delete, because only the client knows both.

## What Changes

- Every goal delete tells the API the goal's attainment and the control it was deleted from, for the `goal_deleted` event. Each goal in a bulk delete reports its own attainment.
- Nothing changes for players: the buttons, confirmations and requests' outcomes stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `goal-deletion`: a delete reports the goal's attainment and its source.

## Impact

- `entities/goal` (`deleteGoal`), `features/goal-planning` (`remove`, `removeMany`, `goalDeleteAttainments`), and the Goals page's row menu, reached card and bulk controls.
- Companion API change: `report-goal-delete-context` in `tacticus-planner-api`, which merges first.
