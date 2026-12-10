# quest-event-teams Specification

## Purpose

Suggests a team for each Quest Event battle from the synced roster: the featured hero pinned, then the strongest units that pass the battle's hard rules and its bonus objectives, with every unit's power taken at the tier's rarity cap.

## Requirements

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

### Requirement: Eligibility applies the hard rules and the objective filters

A unit SHALL be **eligible** for a battle when it is an owned character (not a MoW), it is not the featured hero, its faction is in the quest's `allowedFactionIds`, and it passes every **active** restriction:

| Objective          | A unit passes when                               |
| ------------------ | ------------------------------------------------ |
| `NotTrait` t       | it does not have trait t                         |
| `NotFaction` f     | its faction is not f                             |
| `NotDamageType` d  | `characterDealsDamageType(unit, d)` is false     |
| `HasRangedAttack`  | it has a ranged weapon                           |
| `MaxHits` n        | none of its weapons has more than n hits         |
| `MinHits` n        | at least one of its weapons has n hits or more   |
| `UseNoSummons`     | its catalog `summons` is not `forced`            |
| `DoNoHealOrRepair` | it has neither the Healer nor the Mechanic trait |

A restriction SHALL be **active** unless the featured hero fails it, in which case the objective is **unreachable** and does not filter anyone. `DamageType` and `NoDamageTakenByAnyHero` SHALL NOT filter units.

Assumptions:

- `HasRangedAttack`, `MaxHits` and `MinHits` read the unit's served weapons; `DoNoHealOrRepair` is read from traits. A unit test pins known cases for each.

#### Scenario: No Psyker

- **GIVEN** Nubari battle 11 (`NotTrait` Psyker) and an owned Ultramarines Psyker
- **THEN** that unit is not eligible, and the battle's other allowed units are

#### Scenario: Featured hero breaks a restriction

- **GIVEN** a battle with `NotFaction` Ultramarines in a quest whose featured hero is an Ultramarine
- **THEN** the objective is unreachable and Ultramarines units stay eligible

### Requirement: The team is the featured hero plus the strongest eligible units

The suggested team SHALL be the featured hero followed by the eligible units with the highest capped power, up to `deploySlots` − 1, ties broken by unit id. When the battle has a `DamageType` d objective and neither the featured hero nor any picked unit deals d, the weakest picked unit SHALL be replaced by the strongest eligible unit that deals d, if one exists. Each member SHALL show its portrait, name, its rarity and stars and its rank at the cap as icons (the featured hero at the cap's own), as the enemy rows show theirs, and its capped power; a member below the cap SHALL say "below cap" to assistive technology. The team's footer SHALL show the clear estimate of `quest-event-clear-estimates` when the battle has one, else the team's total capped power.

#### Scenario: Five slots

- **GIVEN** Nubari battle 17 (Mythic, 5 slots, `NotTrait` Flying) and 10 eligible units
- **THEN** the team is Nubari and the 4 non-Flying eligible units with the highest capped power

#### Scenario: Damage type swap

- **GIVEN** a 3-slot battle with `DamageType` Bolter, a featured hero without Bolter, and the two strongest eligible units without Bolter
- **THEN** the weaker of the two is replaced by the strongest eligible Bolter unit

### Requirement: Objectives show whether the team meets them

Each objective chip in the battle detail SHALL gain a badge: "Met" when the team meets it (every member passes, or for `DamageType` one member deals the type), "Unreachable: {featured hero} {reason}" when the featured hero fails it ("skip for 100 points"), "No eligible unit" for a `DamageType` no one can meet, and "Depends on play" for `NoDamageTakenByAnyHero`. Badges SHALL carry accessible text, not colour alone.

#### Scenario: Unreachable

- **GIVEN** the featured hero has the Flying trait and the battle has `NotTrait` Flying
- **THEN** the chip reads "Unreachable: Nubari has Flying · skip for 100 points"

### Requirement: Short rosters and missing data are explained

With fewer eligible units than `deploySlots` − 1, the team SHALL show the units it has and "Only N eligible units for M slots". When the team has fewer than 3 members, it SHALL also say "A battle needs at least 3 units". When the roster is not synced, the section SHALL show the featured hero only and a sync prompt. When the unit power data is absent or failed, members SHALL show without power and the team SHALL be ordered by rarity, then rank, then id, with the notice "Power unavailable".

#### Scenario: Nobody eligible

- **GIVEN** the player owns no unit of an allowed faction
- **THEN** the team shows Nubari alone, "Only 0 eligible units for 2 slots" and "A battle needs at least 3 units"

### Requirement: Team layout and copy

The team and its estimate SHALL sit in the battle detail under the score inputs on both layouts (on a phone, in the full-screen battle view). The featured hero SHALL be marked with a pin icon named "featured" for assistive technology. Copy SHALL be localized in en, de, es and fr, and the Quest tour SHALL gain a team step.

#### Scenario: Mobile

- **GIVEN** a 420px viewport
- **WHEN** the player opens battle 4
- **THEN** the team shows in the full-screen battle view under the score inputs

### Requirement: The options dialog compares rarity and rank, with off-objective units apart

The "All N options" dialog SHALL list the featured hero pinned on top, then every eligible unit strongest first, each with its rarity, stars and rank at the cap as icons instead of its power; the footer SHALL keep the picked team's power. Below a divider ("N units break an objective") it SHALL list the units of the allowed factions that break an active objective, strongest first, still pickable to compare power. A unit whose own rarity, stars or rank is above the tier's cap SHALL carry a "lowered" mark, in the dialog and in the suggested team, whose hint (tooltip on hover, popover on tap) shows the unit's own rarity, stars and rank and what it fights at here.

#### Scenario: No Psyker

- **GIVEN** Nubari battle 11 (`NotTrait` Psyker), an owned Ultramarines non-Psyker and an owned Blood Angels Psyker
- **WHEN** the player opens all options
- **THEN** the dialog lists Nubari, the non-Psyker, then "1 unit breaks an objective" and the Psyker

#### Scenario: A unit above the cap

- **GIVEN** a Gold 3 unit in a Rare battle's options
- **WHEN** the player taps its "lowered" mark
- **THEN** a popover shows "Yours" with its own rarity, stars and Gold 3, and "Fights here at" with the Rare cap's

### Requirement: The team prefers a healer, mechanic or summoner as a tie-break

When neither the featured hero nor any picked unit has a preferred role, the weakest pick SHALL be replaced by the strongest eligible unit with one, before the damage type swap (which then replaces another pick when it can). The preferred roles SHALL be healer (Healer trait), mechanic (Mechanic trait) and summoner (catalog `summons` other than none). Like the LE suggestions' support swap, the role only breaks ties: the team with the role pick SHALL be kept only when its clear verdict is clears or close and at least the strongest team's.

#### Scenario: A healer breaks a tie

- **GIVEN** a 3-slot battle the strongest team clears comfortably, and an eligible Healer weaker than the second pick
- **WHEN** the team with the Healer still clears comfortably
- **THEN** the Healer replaces the second pick

#### Scenario: A much stronger unit wins

- **GIVEN** a team that clears comfortably and a Healer whose team would only clear closely
- **THEN** the strongest team is suggested

#### Scenario: No estimate

- **GIVEN** a battle without enemy power
- **THEN** the role pick is kept when its team keeps 95% of the strongest team's power, or when power is unknown

### Requirement: Objectives decide which roles count

On a battle with a `DoNoHealOrRepair` or `NoDamageTakenByAnyHero` objective, summoner SHALL be the only preferred role, since summons distract enemies. With `UseNoSummons` in force, summoner SHALL NOT count; units that summon on their own (`summons` forced) stay out of such a battle.

#### Scenario: Summoner on a no-damage battle

- **GIVEN** a battle with `NoDamageTakenByAnyHero` and no summoner in the strongest team
- **THEN** the preferred role is summoner, and a healer does not count

#### Scenario: No summons

- **GIVEN** a battle with `UseNoSummons`
- **THEN** a forced summoner is not eligible, and an optional summoner does not count as a role

### Requirement: Role icons and objectives in the options dialog

Team members and the options dialog's rows SHALL show the unit's role icons (Healer, Mechanic, summon) beside its name, each named for assistive technology. The options dialog SHALL show the battle's objective chips, with the team's badges, above the list.

#### Scenario: Options with a healer

- **GIVEN** an eligible unit with the Healer trait
- **WHEN** the player opens all options
- **THEN** its row shows the Healer icon beside its name, under the battle's objective chips
