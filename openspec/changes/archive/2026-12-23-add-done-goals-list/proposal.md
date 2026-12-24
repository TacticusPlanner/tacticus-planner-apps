## Why

A goal marked done leaves the Goals page for good once its Undo has run out. It still uses one of the 200 goals per type, so a player at the limit has done goals they can neither see nor delete, and a goal marked done by mistake can't come back.

## What Changes

- The status filter gets a **Done** option that lists the goals marked done.
- A done goal can be **reopened** or deleted, one at a time or from the select bar.
- The "all goals done" empty states link to the Done list.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goals-navigation`: the Done status.
- `goal-status-actions`: Reopen in the row menu.
- `goal-bulk-actions`: Reopen in the select bar.

## Impact

- `apps/web`: the Goals page, the status filter, `useGoalActions`, locales en/de/es/fr and the page tour.
- No API change: `POST /api/v1/goals/status` already accepts Completed goals moving to Active.
