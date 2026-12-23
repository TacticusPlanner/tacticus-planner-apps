## ADDED Requirements

### Requirement: The form's starts follow the synced unit

When a sync changes the selected unit's rank, progression or ability levels while the creation form holds it, the Rank, Ascension and Ability starts SHALL move to the new levels. A target the user picked SHALL be kept while it is above the new start. When the API refuses a creation with `validation`, the form SHALL stay open with its draft and SHALL start a player-data sync.

#### Scenario: Synced on another device

- **GIVEN** the form shows Bellator from Silver3 to Gold3, and another device has synced Bellator at Gold1
- **WHEN** the roster syncs
- **THEN** the form shows Gold1 to Gold3

#### Scenario: Target already reached

- **GIVEN** the form shows an Ascension target the unit has already reached on another device
- **WHEN** the API refuses the creation
- **THEN** the form stays open, the roster syncs, and the target moves above the new start
