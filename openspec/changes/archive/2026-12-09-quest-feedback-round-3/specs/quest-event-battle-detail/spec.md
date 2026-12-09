## MODIFIED Requirements

### Requirement: The battle header states the lineup rules

The detail SHALL open with the battle number in the game's node frame and the title "Battle N · Tier" (the phone's full-screen view carries the title in its own header), then one facts row: the battle's maximum points, followed by an "i" button ("Battle rules") whose popover spells out every rule: the deploy slots ("3 units, Nubari included"), the rarity cap with its labelled parts ("abilities N", "items N"), the Lightning Victory turn count, the enemy power and the maximum points. The cap's parts SHALL be read from `game-domain` (`abilityCapByRarity`, the progression and rank caps) and the served equipment ladder for that rarity. The enemy power is the served `power`, else the power computed from the enemies as `quest-event-clear-estimates` defines it, else "Enemy power not recorded". Below the header the detail SHALL read: the suggested team and its estimate, the objective chips, the board's facts and the board, the enemies, the drop.

Assumptions:

- Units above the cap are clamped to it in the battle: stars and rank, ability levels, and items (see `quest-event-teams`), confirmed by Severyn.

#### Scenario: Nubari battle 4

- **GIVEN** Nubari battle 4 (Uncommon, position 1, `lightningVictoryTurns` 2)
- **THEN** the facts row shows "Up to 600 points" and the "i" popover shows "Uncommon cap:" with the cap icons
- **AND** its "i" popover shows "3 units, Nubari included", "abilities 17", "Lightning Victory in 2 turns" and "Enemy power 1,183"
