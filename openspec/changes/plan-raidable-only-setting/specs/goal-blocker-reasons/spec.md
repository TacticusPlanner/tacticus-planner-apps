## ADDED Requirements

### Requirement: Unlocks at lists battles that need 3 medals

While "Raidable only" (`plan-raidable-only`) is on, the "Unlocks at" list of a material with no farm location SHALL include the manual battles the setting left out that drop it, before every other node. Each SHALL read "needs 3 medals" in place of a number of battles to go.

#### Scenario: The next unbeaten battle

- **GIVEN** the setting is on and a goal is blocked on a material only the player's next unbeaten battle drops
- **WHEN** the player opens the goal's Blocked tooltip
- **THEN** "Unlocks at" lists that battle with "needs 3 medals"

#### Scenario: A beaten battle with 1 medal

- **GIVEN** the setting is on and the player recorded 1 medal on the only reached battle that drops a material, and a locked node also drops it
- **THEN** "Unlocks at" lists the 1-medal battle first with "needs 3 medals", then the locked node with its battles to go
