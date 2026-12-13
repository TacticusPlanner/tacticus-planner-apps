## Why

UserJot [REQ-291](https://tacticusplanner.userjot.com/feedback/p/add-rotating-shops-for-character-shards) (tacticus-planner-apps#103): a player asked for Guild and Guild War shop rotations to count as shard sources so a unit like Kariyan isn't "blocked" for not being farmable. The Shops group already does this, but it starts unselected on every new goal. A unit no campaign node drops shards for then gets "No accessible farming location provides a required resource." until the player finds and ticks a shop offer, and that message doesn't point to Shops or Onslaught.

## What Changes

- On a new Unlock or Ascension goal, when no campaign node drops the unit's regular shards and a shop sells them, the Shops group starts selected with every regular-shard shop offer checked. Mythic offers stay unchecked. The Edit goal dialog keeps the goal's saved sources.
- A goal blocked on a unit's shards (NoFarmLocation) says where to fix it: "Get these shards from a shop or Onslaught? Turn that source on under Acquisition sources in Edit goal." on the goal's status details and on Insights' "Can't be farmed" rows. Upgrade materials don't get the line.

## Impact

- `apps/web`: `useAcquisitionSourceSelection` (new `defaultShopsWhenNoCampaign` option, passed by the create form), `entities/goal-farming` (`isShardResourceId`), goal status badge, Insights holding-back card, `common` locale strings (en, de, fr, es).
- Specs: `goal-acquisition-source-picker` (modified default selection, new blocker hint requirement).
