## Why

A player couldn't find a way to see which goals are nearly done (V2 survey). Goals already sorts by raid days needed, but "Duration" doesn't read as "what finishes soonest", and nothing orders goals by how far along they are.

## What Changes

- Goals' **Duration** sort reads **Quickest to finish** in every locale. Its order and stored value (`duration`) stay the same.
- New **Closest to done** sort: goals by the progress percentage they show, highest first. Reached goals and goals with no percentage (Unknown progress, an Upgrade goal with no materials) come last. Ties and that tail keep priority order.
- The notice above a sorted list names the new sort.
- Sort becomes a labelled select (style guide rule 3): four orders with long names don't fit a segmented button, least of all in the phone's View sheet. Its per-option help copy, which the segmented button never showed, is removed.

## Capabilities

### Modified Capabilities

- `goals-navigation`: Sort gains Closest to done; Duration is renamed Quickest to finish.
- `global-goal-priority`: the priority-order requirement names the renamed sort requirement.

## Impact

- `apps/web`: Goals sort model (`orderRowsBySort`, `orderRowsByProgress`), the sort control, the reorder notice, and `goals.filters.sort*` / `goals.order.sortBlocksReorder*` copy in every locale. No API change.
