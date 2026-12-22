## ADDED Requirements

### Requirement: The Upgrades step says when Raidable only left upgrades out

While "Raidable only" (`plan-raidable-only`) is on and the search left out at least one unit's upgrade because a material it needs drops only at manual battles, the Upgrades step SHALL show a note above the list saying that upgrades were left out by the setting, for how many units (each counted once), and offer a control that opens Planning Settings. It SHALL count only upgrades that could be estimated with the setting off as far as farm locations go; a material no reached battle drops SHALL NOT count. The note SHALL NOT show while the setting is off or when nothing was left out.

Turning the setting off from there SHALL run the search again and keep the player on the Upgrades step.

#### Scenario: A legendary material only the next battle drops

- **GIVEN** the setting is on, and upgrades of 2 units need materials whose only reached location is a manual battle
- **WHEN** the search ends
- **THEN** those upgrades are not recommended, and the note says upgrades of 2 units were left out by Raidable only

#### Scenario: Turning the setting off

- **GIVEN** the note is shown
- **WHEN** the player opens Planning Settings from it and turns "Raidable only" off
- **THEN** the search runs again with manual battles and the note is gone

#### Scenario: Locked, not manual

- **GIVEN** the setting is on and the only upgrade that can't be estimated needs a material no reached battle drops
- **THEN** the note is not shown
