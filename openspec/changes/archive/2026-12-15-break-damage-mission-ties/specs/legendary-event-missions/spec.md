## MODIFIED Requirements

### Requirement: Damage missions need damage and waves

A `damageType` mission whose text names a damage target ("Defeat 15 waves…, Deal 25k Psychic damage") SHALL need both its damage (25,000) and its waves (its count, 15), and SHALL be done once both are. A won token SHALL add, as an estimate, the damage: the battle's enemy health (each wave enemy's health at its ladder row, times its count, summed) times the non-reserve members' average share of the damage type, where a unit's share is how many of its damage sources (melee, ranged, each active and passive ability damage) are of that type out of all of them, and a damage type its damage-profile exclusions name counts for nothing; and the battle's waves, whoever plays. Its label SHALL read "Deal 25,000 Psychic damage and defeat 15 waves". The Missions order SHALL weigh a damage mission's progress by its part furthest behind (more damage breaking a tie, as when the waves bound every play), and its rows SHALL show both counts ("12,500/25,000 damage, 6/15 waves"). A text without a damage target SHALL keep the waves amount and label.

#### Scenario: Damage from enemy health

- **GIVEN** a battle with 6 waves and 20,000 enemy health, the mission "Deal 25k Psychic damage" with 15 waves, and a team of two units, one dealing only Psychic damage and one only Physical
- **WHEN** the mission amount of a token on that battle is computed
- **THEN** it adds about 10,000 damage and 6 waves

#### Scenario: Waves still needed

- **GIVEN** a battle with 6 waves and 1,000,000 enemy health and the same team
- **WHEN** three tokens on such battles are played
- **THEN** the first reaches the 25,000 damage, and the mission finishes with the third, at 15 waves

#### Scenario: More damage breaks a waves tie

- **GIVEN** a battle with 6 waves and 40,000 enemy health, the mission "Deal 25k Psychic damage" with 15 waves, and two teams on it whose Psychic shares are a half and a quarter (20,000 and 10,000 damage, both ahead of 6 of 15 waves)
- **WHEN** the Missions order is built
- **THEN** the half-Psychic team plays first
