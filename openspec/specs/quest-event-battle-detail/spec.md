# quest-event-battle-detail Specification

## Purpose

Shows one Quest Event battle in full: its board, its enemies with level and stats, the rarity cap and deploy slots, the Lightning Victory turns, the bonus objectives with their scores, and the upgrade it can drop with the player's goal need for it.

## Requirements

### Requirement: The battle header states the lineup rules

The detail SHALL open with the battle number in the game's node frame and the title "Battle N · Tier" (the phone's full-screen view carries the title in its own header), then one facts row: the tier's rarity icon with "<Tier> cap:" and the cap's stars and rank as icons, and the battle's maximum points, followed by an "i" button ("Battle rules") whose popover spells out every rule: the deploy slots ("3 units, Nubari included"), the rarity cap with its labelled parts ("abilities N", "items N"), the Lightning Victory turn count, the enemy power and the maximum points. The cap's parts SHALL be read from `game-domain` (`abilityCapByRarity`, the progression and rank caps) and the served equipment ladder for that rarity. The enemy power is the served `power`, else the power computed from the enemies as `quest-event-clear-estimates` defines it, else "Enemy power not recorded". Below the header the detail SHALL read: the suggested team and its estimate, the objective chips, the board's facts and the board, the enemies, the drop.

Assumptions:

- Units above the cap are clamped to it in the battle: stars and rank, ability levels, and items (see `quest-event-teams`), confirmed by Severyn.

#### Scenario: Nubari battle 4

- **GIVEN** Nubari battle 4 (Uncommon, position 1, `lightningVictoryTurns` 2)
- **THEN** the facts row shows "Uncommon cap:" with the cap icons and "Up to 600 points"
- **AND** its "i" popover shows "3 units, Nubari included", "abilities 17", "Lightning Victory in 2 turns" and "Enemy power 1,183"

### Requirement: The board image is shown with an unavailable state

The detail SHALL show the board for the served `boardId` and `spawnPointsSet` with the shared board preview (`battle-board-preview`), always (no disclosure), centred and as wide as the detail allows up to 28rem, above the enemies on both layouts. Right above the board a row SHALL show the deploy slots, the Lightning Victory turns and the enemy power, each as its game icon and number, named in full in its hint ("3 units, Nubari included", "Lightning Victory in 2 turns", "Enemy power 1,183"). A board with no grid and no art (or art that fails to load) SHALL show the "Map not available" placeholder used by the LE preview.

#### Scenario: Missing board

- **GIVEN** a `boardId` with no shipped art and no `battle-boards` record
- **THEN** the placeholder shows, and the rest of the detail renders

#### Scenario: Parasite battle 6

- **GIVEN** Parasite of Mortrex battle 6, whose board marks 4 player hexes
- **THEN** the row above the board shows 4 deploy slots

### Requirement: Enemies are shown with level and stats, pickups apart

The detail SHALL list the served enemies in served order with the shared battle-preview enemy tiles: portrait, localized name, "×N" above 1, and the level from `ladderIndex` as `legendary-event-battle-preview` defines it, including its unknown-level fallback. Tapping a tile SHALL open the same enemy detail (popover on desktop, bottom sheet on mobile) with the Library link. Entries whose NPC is classified as a loot object (the board power-ups) SHALL be listed apart under "Board pickups" with no level. The header SHALL show the total enemy count, pickups excluded.

#### Scenario: Nubari battle 4 enemies

- **THEN** the detail lists Terminator ×1, Bloodletter ×3 and Traitor Guardsman ×2, each at its index-7 level, with "6 enemies"

#### Scenario: Power-up

- **GIVEN** Nubari battle 9, which serves `powupArmor`
- **THEN** it shows under "Board pickups" and is not counted as an enemy

### Requirement: Objectives are shown as chips with their scores

Each served objective SHALL show as a chip with an icon, localized wording and its score. The wording per type:

| Type                     | Wording (en)                    |
| ------------------------ | ------------------------------- |
| `NoDamageTakenByAnyHero` | No unit takes damage            |
| `NotTrait`               | No {trait} units                |
| `NotFaction`             | No {faction} units              |
| `NotDamageType`          | No {damage type} damage         |
| `DamageType`             | Deal {damage type} damage       |
| `HasRangedAttack`        | Only units with a ranged attack |
| `MaxHits`                | Units with at most {n} hits     |
| `MinHits`                | Units with at least {n} hits    |
| `UseNoSummons`           | No summons                      |
| `DoNoHealOrRepair`       | No healing or repair            |

Traits, factions and damage types SHALL be localized by id. The chip's icon SHALL be the shared objective icon Legendary Events use: the trait, faction or damage-type art with a red X badge for `NotTrait`, `NotFaction` and `NotDamageType`; the summon and heal glyphs with a red X badge for `UseNoSummons` and `DoNoHealOrRepair`; the hits icon with a "≤" badge for `MaxHits` and "≥" for `MinHits`; the plain damage-type art for `DamageType` and the ranged icon for `HasRangedAttack`; no icon for `NoDamageTakenByAnyHero`. No separate "not" or check marker SHALL lead the chip. The red X badge SHALL use the destructive colour token, so it follows the theme. The lineup-restricting types (`NotTrait`, `NotFaction`, `NotDamageType`, `HasRangedAttack`, `MaxHits`, `MinHits`, `UseNoSummons`, `DoNoHealOrRepair`) SHALL carry accessible restriction text, not colour alone. The score entry SHALL show the same icon beside each objective. An unknown type SHALL show its raw type with its score. The same chips SHALL show, compact, on the battle row: the icon and the score, or the objective's words and score when it has no icon, never a bare number.

#### Scenario: Nubari battle 4 objectives

- **THEN** the chips read "No Rapid Assault units · 100" and "No Blast damage · 100", both marked as restrictions, each led by its trait or damage-type icon with a red X badge

#### Scenario: A hits bound reads as a bound

- **GIVEN** a battle with "Units with at most 3 hits"
- **THEN** its chip shows the hits icon with a "≤" badge, not a "no" marker

### Requirement: The drop shows its odds and the player's goal need

The detail SHALL show the drop's material icon and localized name, its odds as the dice icon with "75% per win", and the goal need for that material from `goal-farming` over the player's active goals: "Have X / need Y" and "Needed by" with an "N goals" chip that opens the goals needing it (each unit's portrait, name and target) in a popover, in goal priority order. With no active goal needing it, it SHALL say "No goal needs this". The "About the odds" disclosure SHALL have a touch target of at least 44 px and say that the jar gives exactly the numerator's drops in every denominator's wins ("every 4 wins give exactly 3"). A battle row SHALL show the drop's material icon with the same rate, and "Drops {name}: 75% per win" as its hint and accessible text.

Assumptions:

- Quest drops use the jar system (wiki), so the odds are per won attempt and a dry streak ends within the denominator's wins.

#### Scenario: Mythic drop

- **GIVEN** Nubari battle 17 drops `upgHpM004` at 1 in 6, and one goal needs 2 of it with 0 owned
- **THEN** the detail shows "17% per win", "Have 0 / need 2" and a "1 goal" chip that lists that goal

### Requirement: Loading and missing data are distinct

While `npcs` is loading, tiles SHALL show the raw id with no level. A `quest-events` failure SHALL be handled by the tracker. A failed goal-need read SHALL hide the need line only, with a short notice.

#### Scenario: NPCs failed

- **GIVEN** the `npcs` read failed
- **THEN** the tiles show raw ids with "Level unknown", and the header, objectives and drop still render
