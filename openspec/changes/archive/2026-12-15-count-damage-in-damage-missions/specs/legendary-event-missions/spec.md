## MODIFIED Requirements

### Requirement: A token's mission amount

For a tracked open mission, a won token SHALL add: for `defeatFaction`, the enemies of the mission's faction (or trait) across the battle's waves; for `defeatWithAlliance` and `defeatWithDamageType`, every enemy of the battle when the token progresses the mission (an estimate); for `damageType`, see Damage missions need damage and waves; for `useAbilitiesWithAlliance`, one per non-reserve member of the alliance (an estimate); for `winWithoutTrait`, 1 when it progresses the mission. Untracked kinds have no amount.

#### Scenario: Faction count from waves

- **GIVEN** a battle whose waves hold 12 Orks and the open mission "Defeat 30 Orks"
- **WHEN** the mission amount of a token on that battle is computed
- **THEN** it is 12, not an estimate

## ADDED Requirements

### Requirement: Damage missions need damage and waves

A `damageType` mission whose text names a damage target ("Defeat 15 waves…, Deal 25k Psychic damage") SHALL need both its damage (25,000) and its waves (its count, 15), and SHALL be done once both are. A won token SHALL add, as an estimate, the damage: the battle's enemy health (each wave enemy's health at its ladder row, times its count, summed) times the non-reserve members' average share of the damage type, where a unit's share is how many of its damage sources (melee, ranged, each active and passive ability damage) are of that type out of all of them, and a damage type its damage-profile exclusions name counts for nothing; and the battle's waves, whoever plays. Its label SHALL read "Deal 25,000 Psychic damage and defeat 15 waves". The Missions order SHALL weigh a damage mission's progress by its part furthest behind, and its rows SHALL show both counts ("12,500/25,000 damage, 6/15 waves"). A text without a damage target SHALL keep the waves amount and label.

#### Scenario: Damage from enemy health

- **GIVEN** a battle with 6 waves and 20,000 enemy health, the mission "Deal 25k Psychic damage" with 15 waves, and a team of two units, one dealing only Psychic damage and one only Physical
- **WHEN** the mission amount of a token on that battle is computed
- **THEN** it adds about 10,000 damage and 6 waves

#### Scenario: Waves still needed

- **GIVEN** a battle with 6 waves and 1,000,000 enemy health and the same team
- **WHEN** three tokens on such battles are played
- **THEN** the first reaches the 25,000 damage, and the mission finishes with the third, at 15 waves
