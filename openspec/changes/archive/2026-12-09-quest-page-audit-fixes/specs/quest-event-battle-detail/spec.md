## MODIFIED Requirements

### Requirement: The battle header states the lineup rules

The detail SHALL open with the battle number in the game's node frame and the title "Battle N · Tier" (the phone's full-screen view carries the title in its own header), then the deploy slots ("3 units, Nubari included"), the rarity cap for the tier and what it limits, the Lightning Victory turn count, the enemy power (the served `power`, else the power computed from the enemies as `quest-event-clear-estimates` defines it, else "Enemy power not recorded"), and the battle's maximum points. The cap line SHALL name the tier's rarity and its labelled parts: its maximum stars, rank name, "abilities N" and "items N", read from `game-domain` (`abilityCapByRarity`, the progression and rank caps) and the served equipment ladder for that rarity. Below the header the detail SHALL read: the score inputs, the suggested team and its estimate, the objective chips, the board, the enemies, the drop.

Assumptions:

- Units above the cap are clamped to it in the battle: stars and rank, ability levels, and items (see `quest-event-teams`), confirmed by Severyn.

#### Scenario: Nubari battle 4

- **GIVEN** Nubari battle 4 (Uncommon, position 1, `lightningVictoryTurns` 2)
- **THEN** the header shows "Battle 4 · Uncommon", "3 units, Nubari included", "Uncommon cap: Uncommon 4★ · Bronze I · abilities 17", "Lightning Victory in 2 turns", "Enemy power 1,183" and "Up to 600 points"

### Requirement: The board image is shown with an unavailable state

The detail SHALL show the board for the served `boardId` and `spawnPointsSet` with the shared board preview (`battle-board-preview`), always (no disclosure), at the detail's full width above the enemies on both layouts. A board with no grid and no art (or art that fails to load) SHALL show the "Map not available" placeholder used by the LE preview.

#### Scenario: Missing board

- **GIVEN** a `boardId` with no shipped art and no `battle-boards` record
- **THEN** the placeholder shows, and the rest of the detail renders

### Requirement: The drop shows its odds and the player's goal need

The detail SHALL show the drop's material icon and localized name, its odds as the dice icon with "75% per win", and the goal need for that material from `goal-farming` over the player's active goals: "Have X / need Y" and up to 3 units that need it, in goal priority order. With no active goal needing it, it SHALL say "No goal needs this". The "About the odds" disclosure SHALL have a touch target of at least 44 px. A battle row SHALL show the drop's material icon with the same rate, and "Drops {name}: 75% per win" as its hint and accessible text.

Assumptions:

- Quest drops use the jar system, not mercy, so the odds are per won attempt and are not shown as a guarantee.

#### Scenario: Mythic drop

- **GIVEN** Nubari battle 17 drops `upgHpM004` at 1 in 6, and one goal needs 2 of it with 0 owned
- **THEN** the detail shows "17% per win" and "Have 0 / need 2" with that goal's unit
