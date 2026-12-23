## MODIFIED Requirements

### Requirement: Each player can keep their raid readiness private

Guild Settings SHALL show every linked member a Raid readiness switch, "Share my raid tokens and bomb readiness with my guild". It SHALL be on while the account's preferences lack `GuildRaidHideReadiness`, and turning it off SHALL save that preference with the account's other settings. While the settings load, the switch SHALL be disabled; when they fail to load, it SHALL show an error with retry and stay disabled. A failed save SHALL show an error and put the switch back. The card SHALL say that the guild sees an estimate of the player's raid tokens and bomb on the Overview, worked out from their last sync and the guild's raid hits, and that turning it off shows them as "Not shared". It SHALL link to the Overview, or to Your overview when the caller's role doesn't see the Overview. Turning the switch SHALL make the next readiness view use the new choice.

#### Scenario: Default is shared

- **GIVEN** an account that never changed the switch
- **WHEN** they open `/guild/settings`
- **THEN** the switch is on

#### Scenario: Opting out

- **WHEN** the player turns the switch off
- **THEN** the settings are saved with `GuildRaidHideReadiness` in `preferences`, and the switch stays off after a reload

#### Scenario: Readiness follows the switch

- **GIVEN** a Member who sees the Overview and opened it in the same session
- **WHEN** they turn the switch off and return to the Overview
- **THEN** their row says "Only you see this"

#### Scenario: Settings fail to load

- **WHEN** the account settings cannot be read
- **THEN** the switch is disabled and an error with retry shows
