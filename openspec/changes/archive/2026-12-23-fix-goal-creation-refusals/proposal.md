# Fix goal creation refusals

## Why

The create goal form fills its "from" values once, from the roster cached on the device. When another device or the Link app has synced since, those values are older than the roster the API checks against, and the form keeps showing them even after a sync.

## What Changes

- A sync that changes the selected unit's levels moves the form's starts, keeping the targets the user picked.
- When the API refuses a creation with `validation`, the form stays open and the roster syncs, so the refused values are replaced by the current ones.

## Impact

- Spec: `goal-creation`.
- Companion `tacticus-planner-api` change of the same name: it raises an older start itself, and accepts shop shards for Machines of War, which was the larger part of the refusals.
