## Why

A reached goal can only be deleted. The plan loses the record that the player finished it, and analytics can't tell a finished goal from an abandoned one: the API reports `goal_completed` when a goal becomes Completed, but nothing on the Goals page sets that status.

## What Changes

- **Mark done** in a reached goal's row menu and in the select bar. It sets the goal's status to Completed. Delete stays.
- **Mark all done** in the toolbar while the status filter is Reached.
- **Undo** in the toast of all three, which restores each goal's status and place. None of them asks for a confirmation.
- **Done goals leave the Goals page**, as archived ones do: no status lists them and no count includes them.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-status-actions`: Mark done in the row menu.
- `goal-bulk-actions`: Mark done in the select bar.
- `goals-navigation`: Completed goals are off the page; Mark all done on the Reached status.

## Impact

- `apps/web/src/fsd/pages/goals`: the row menu, the bulk actions, the toolbar and the page's row set.
- `apps/web/src/fsd/features/goal-planning`: `useGoalActions().setStatusMany` accepts Completed.
- Locales en/de/es/fr, including the page tour.
- No API change: `POST /api/v1/goals/status` already accepts Completed and reports `goal_completed`.
