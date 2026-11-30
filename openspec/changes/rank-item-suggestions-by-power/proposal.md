## Why

My game › Items › Suggestions picks spares by rarity, then level, then crit or block chance. That ignores how many hits a character lands. Crit items at one rarity are balanced to the same chance × crit damage, and replay logs show crits and blocks chain (a hit can only crit, or be blocked, if the hit before it did). So the best crit item depends on the character's hits, and a higher rarity is not always better.

## What Changes

- Suggestions rank each slot's spares by the in-game Power they add (the ported Power formula already counts hits, chained crits and blocks, boosters and two crit slots). Equal Power keeps the rarity, level and chance order. When Power can't be worked out (an unknown unit or item, or no `unit-power` data), the old order is used.
- A spare that lowers Power is no longer suggested, even at a higher rarity.
- Each power-ranked row shows the Power it adds; a Crit or Crit Booster row on a character with two or more hits also shows crits expected per attack before and after.
- A new reason, "Adds the most Power", when only Power prefers the spare (e.g. a bigger crit over a higher chance).
- "How suggestions work" explains the Power ranking and notes that block items do nothing against Psychic damage.

## Capabilities

### New Capabilities

- `item-suggestions`: how Items › Suggestions picks and explains spares.

## Impact

- `packages/game-domain`: `itemCombatStats`, `expectedChainedProcs`, `mostWeaponHits` exported from `unit-power`.
- `apps/web`: `pages/my-game` items model (`loadout`, `item-power`, `suggestions`, `use-my-items-data`), suggestion cards, `myItems.suggestions` copy in every locale. No API change.
