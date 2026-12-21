## Why

Severyn (Dec 15 2026): the Missions order counted "Deal 25k Psychic damage" missions as waves for any team with one unit of that damage type, so it neither preferred battles with more enemy health nor teams dealing more of the type, and swaps stopped after one matching unit. The game's mission is two tasks, both needed: "Defeat 15 waves" and "Deal 25k Psychic damage".

## What Changes

- A damage mission (`damageType` with a damage target in its text) needs its damage and its waves; it is done once both are.
- A token's damage: the battle's enemy health (each enemy's health at its ladder row, summed over the waves) times the members' average share of the damage type (each unit's melee, ranged and ability damage sources weigh the same). Every token counts the battle's waves.
- The Missions order weighs a damage mission by its part furthest behind, so it plays battles with more enemy health and teams dealing more of the type first.
- Missions order swaps keep swapping units of the type in for a damage mission (one per step, the one dealing more of it on a sure depth tie), still only on Safe clears.
- Labels read "Deal 25,000 Psychic damage and defeat 15 waves"; plan rows show damage and waves.

## Impact

apps/web: entities/legendary-event (missions, damage-profile-exclusions, use-mission-label), features/legendary-event-tokens (mission-order, lineup-swaps, token-missions, mission-gains, mission-order-view, token-popovers), en/de/fr/es legendaryEvents.json.
