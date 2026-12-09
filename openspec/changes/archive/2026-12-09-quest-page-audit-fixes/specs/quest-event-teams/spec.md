## MODIFIED Requirements

### Requirement: Unit power is taken at the tier's rarity cap

For a battle of tier rarity R, a unit's **capped power** SHALL be its `character-combat-power` with its synced state clamped to R's cap:

- progression: at most R's highest progression step (its max stars), and rank at most `maxRankForProgression` of that step; slots applied are kept only when the rank is not lowered;
- active and passive ability levels: at most `abilityCapByRarity[R]`;
- each equipped item at or below R: its level at most the maximum level of R's ladder in the served equipment data, with the item's own stats at that level;
- each equipped item above R: counted as the item of the same series at rarity R (the equipment id `I_<Type>_<rarity letter><series>` with R's letter) at that item's highest level; with no such item (relics, series that skip R) it SHALL be left out.

A unit below the cap keeps its own state. The **featured hero** SHALL always use R's highest progression, its max rank, abilities at the cap and no items, with health, armour and damage multiplied by 1.2 before the power formula, whether or not the player owns it. Incursion planning SHALL cap items the same way.

Assumptions:

- The game clamps stars, rank, abilities and items to the cap (confirmed by Severyn); an item above the cap counts as the cap rarity's item of its kind at max level (Severyn, Dec 9 2026). Whether relics are capped is unconfirmed.
- The featured hero's loaner has no items.

#### Scenario: Ability clamp

- **GIVEN** a unit with active 40 and passive 30 in an Uncommon battle
- **THEN** its capped power uses active 17 and passive 17

#### Scenario: Item above the cap

- **GIVEN** a unit with the Epic Bolt Pistol (`I_Crit_E002`) at level 1 and a Mythic relic in a Rare battle
- **THEN** its capped power uses the Rare Bolt Pistol (`I_Crit_R002`) at level 7 and no relic

#### Scenario: Below the cap

- **GIVEN** a Rare unit in a Legendary battle
- **THEN** its capped power equals its normal power

### Requirement: Team layout and copy

The team and its estimate SHALL sit in the battle detail under the score inputs on both layouts (on a phone, in the full-screen battle view). The featured hero SHALL be marked with a pin icon named "featured" for assistive technology. Copy SHALL be localized in en, de, es and fr, and the Quest tour SHALL gain a team step.

#### Scenario: Mobile

- **GIVEN** a 420px viewport
- **WHEN** the player opens battle 4
- **THEN** the team shows in the full-screen battle view under the score inputs
