## ADDED Requirements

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
