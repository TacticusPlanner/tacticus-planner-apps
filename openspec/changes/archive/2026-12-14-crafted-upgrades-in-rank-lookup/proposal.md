## Why

A player asked on Discord for V1's rank lookup "crafted upgrades": with shop events selling Legendary crafted upgrades, they want to see how many of each crafted upgrade a character's rank range takes, and the energy one costs to farm. V2's Rank-up materials tab already shows each rank's slots (crafted ones included, with their recipe) and the base material totals, like V1, but neither version totals the crafted upgrades or prices them in energy.

## What Changes

- The Rank-up materials tab gets a "Crafted upgrades needed" section between "Upgrades by rank" and "Base upgrades needed": each crafted upgrade the range's slots take, how many, Owned and Missing with "Include my upgrades" (applied slots plus crafted copies in the inventory), its rarity, the energy to farm the parts of one, and the energy for the missing ones. A table on desktop, cards on a phone. The name opens the upgrade's Library details.
- Library › Upgrades details of a crafted upgrade show the energy to farm its parts under the recipe.
- Energy prices each basic part at its cheapest battle (energy per drop on average), reached or not. Parts no battle drops are left out and the number is marked "+".

## Capabilities

### Modified Capabilities

- `character-unit-details`
- `library-upgrades`

## Impact

- `apps/web`: `entities/rank-lookup` (`aggregateCraftedUpgrades`), `widgets/upgrade-material` (`craftEnergy`, `CraftEnergyLine`), `pages/library` (Rank-up materials results, Upgrades details), `unitLookup.*` and `upgrades.details.craftEnergy*` copy in every locale. No API change.
