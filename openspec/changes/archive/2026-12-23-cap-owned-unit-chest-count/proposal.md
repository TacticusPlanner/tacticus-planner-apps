## Why

A player with Farsight at red 4 stars and 105 shards had opened 25 chests, but the synced chest count said 37 (REQ-350, apps#1173). The plan priced chests 38 on, at up to 1,500 currency each instead of 400, so it forecast them 100 shards short of a blue star they easily reach. The count was already checked against the shards for a unit not yet unlocked, but not for an owned one.

## What Changes

- **An owned unit's chest count is checked against its shards too.** The shards its reached steps took plus the shards held bound how many chests were opened. The Run status card, the reward outlook, the run forecast and the plan wizard's targets all start from that count.
- A unit past the last step keeps the synced count, since the shards it spent past that step are not known.
- A synced count that is too low is not corrected.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-reward-projection`: how the chests claimed are read from the sync.

## Impact

- `apps/web/src/fsd/entities/legendary-event/lib/reward-projection.ts` and its two other callers. No API or copy change.
