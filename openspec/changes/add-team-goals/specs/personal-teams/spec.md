## ADDED Requirements

### Requirement: Teams create goals for their units

Each team SHALL show a **Create goals** icon button beside Edit and Delete, on its card, table row and phone row. It SHALL open the bulk goal dialog Collection's select mode uses (goal-creation-entry-points), listing the team's characters, core then flex, and then its Machines of War, each once. An owned unit SHALL start from its synced values and an unowned one from its starting rarity (a Machine of War from Common). A team's Incursion MoWs SHALL NOT be listed. Removing a unit SHALL change only the dialog's list. Create goals SHALL be hidden while the roster has never synced, and unavailable with the reason "This team has no units" for a team with no characters and no MoWs. Each run SHALL report `team_bulk_goals_created` with the unit count, goal count and failed unit count, and nothing else.

#### Scenario: Creating goals for a team

- **GIVEN** a synced roster with Marneus Calgar, and a team of Calgar (core), Titus (flex) and a Dreadnought for the Big Trakk Incursion
- **WHEN** the player selects Create goals on the team
- **THEN** the bulk goal dialog lists Calgar at his current values, then Titus and the Dreadnought as units to unlock, and not Big Trakk

#### Scenario: Removing a unit from the dialog

- **WHEN** the player removes Calgar in the dialog
- **THEN** the dialog no longer lists him and the team still has him

#### Scenario: No synced roster

- **GIVEN** the roster has never synced
- **WHEN** the player opens Teams
- **THEN** no team shows Create goals

#### Scenario: A team with no units

- **GIVEN** a team with no characters and no MoWs
- **WHEN** the player selects Create goals
- **THEN** the button says "This team has no units" and opens nothing
