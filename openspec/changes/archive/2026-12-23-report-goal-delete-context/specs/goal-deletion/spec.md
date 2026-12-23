## ADDED Requirements

### Requirement: A delete reports the goal's attainment and its source

Each request that deletes a goal from the Goals page SHALL carry the goal's computed attainment (`Reached`, `NotReached` or `Unknown`), read before the goal leaves the list, and the control it came from: `RowMenu`, `ReachedCard` or `Bulk`. Both are for analytics only. Attainment SHALL be `Unknown`, never `NotReached`, while it is still loading, before the player's roster was first synced, and for any goal it is not computed for.

#### Scenario: Deleting a Reached goal from its card

- **WHEN** the user activates the Delete button on a Reached goal's card
- **THEN** the request carries attainment `Reached` and source `ReachedCard`

#### Scenario: Bulk deleting reached and unreached goals

- **WHEN** the user bulk deletes a Reached goal and a goal that is not Reached
- **THEN** each goal's request carries its own attainment and source `Bulk`

#### Scenario: Deleting before the first sync

- **GIVEN** the player's roster was never synced
- **WHEN** the user deletes a goal from its row menu
- **THEN** the request carries attainment `Unknown` and source `RowMenu`
