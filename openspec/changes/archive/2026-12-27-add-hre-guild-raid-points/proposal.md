## Why

A Guild Raid battle pays Hero Release Event points by the boss's rarity and the damage dealt, but the page only says "1 to
70 per battle". Players can't tell how much damage the next amount needs.

## What Changes

- The Hero Release Event page lists the points of one Guild Raid battle: a row per damage range at the player's Power
  Level, for the boss rarity the player picks.
- The points come from the served `hre` scoring; the damage limits from `global-values`
  `guildRaidDamageTiersByPowerLevel` (tacticus-planner-api#390). Until the API serves them, the list is left out.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hre-payoff`: the page shows the points of a Guild Raid battle.

## Impact

- `packages/game-catalog`: two optional schema fields.
- `entities/hre-mission` and `pages/dailies`: the table and its card.
