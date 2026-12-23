# goal-deletion Specification

## Purpose

Defines how deleting a goal behaves from the user's perspective — how
quickly the goal disappears, what happens if the deletion fails, and what
feedback the user sees — independently of the pause/resume/archive
lifecycle actions `goal-status-actions` covers.

## Requirements

### Requirement: Deleting a goal removes it immediately, without waiting for the network

Confirming a goal's deletion SHALL remove that goal from every list and
view where it currently appears immediately, without waiting for the
delete request to complete. The removal SHALL NOT be gated on that
request's response.

#### Scenario: The goal row disappears on confirmation

- **GIVEN** a goal is visible in a goal list
- **WHEN** the user confirms deleting it
- **THEN** the goal's row disappears from that list immediately, before the
  underlying delete request has resolved

### Requirement: A failed deletion restores the goal and reports the failure

If the underlying delete request fails, the system SHALL restore the goal
to every list it was removed from and SHALL report the failure to the
user. The user SHALL be able to retry the deletion after a restore.

#### Scenario: A failed delete brings the goal back

- **GIVEN** a goal was optimistically removed and its delete request then
  fails
- **WHEN** the failure is received
- **THEN** the goal reappears in the lists it was removed from, and an
  error is shown to the user

### Requirement: A successful deletion shows no success toast

The system SHALL NOT show a success toast or other blocking confirmation
UI when a deletion succeeds. The goal's immediate removal from its lists
is sufficient confirmation.

#### Scenario: No toast appears after a successful delete

- **WHEN** the user confirms deleting a goal and the request succeeds
- **THEN** no success toast is shown

#### Scenario: A subsequent action is not obstructed

- **GIVEN** the user deletes a goal and then immediately acts on another
  goal's row
- **WHEN** they do so
- **THEN** no leftover confirmation or success UI from the prior deletion
  obstructs that action

### Requirement: A Reached goal deletes without confirmation

Deleting a goal whose computed attainment is Reached SHALL act at once, without the confirmation dialog, whether it is started from the goal card's Delete button or from the row menu on either platform. Deleting a goal that is not Reached SHALL keep its confirmation. The removal otherwise behaves as any deletion does (immediate removal, restore on failure, no success toast). Bulk delete keeps its own single confirmation.

#### Scenario: Deleting a Reached goal from its card

- **GIVEN** a Reached goal's card
- **WHEN** the user activates the card's Delete button
- **THEN** the goal is removed at once and no confirmation dialog is shown

#### Scenario: Deleting a Reached goal from the row menu

- **GIVEN** a Reached goal's row or card
- **WHEN** the user picks Delete from its "…" menu
- **THEN** the goal is removed at once and no confirmation dialog is shown

#### Scenario: An unreached goal still confirms

- **GIVEN** an Active goal that is not Reached
- **WHEN** the user picks Delete from its "…" menu
- **THEN** the confirmation dialog opens and nothing is deleted until the user confirms

### Requirement: A delete reports the goal's attainment and its source

Each request that deletes a goal from the Goals page SHALL carry the goal's computed attainment (`Reached`, `NotReached` or `Unknown`), read before the goal leaves the list, and the control it came from: `RowMenu`, `ReachedCard` or `Bulk`. Both are for analytics only. Attainment SHALL be `Unknown`, never `NotReached`, while it is still loading, before the roster holding the goal's unit (characters or Machines of War) was first synced, and for any goal it is not computed for. Once that roster was synced, a Rank, Ability or Ascension goal for a unit the player doesn't own SHALL report `NotReached`.

#### Scenario: Deleting a Reached goal from its card

- **WHEN** the user activates the Delete button on a Reached goal's card
- **THEN** the request carries attainment `Reached` and source `ReachedCard`

#### Scenario: Bulk deleting reached and unreached goals

- **WHEN** the user bulk deletes a Reached goal and a goal that is not Reached
- **THEN** each goal's request carries its own attainment and source `Bulk`

#### Scenario: Deleting a goal for a unit the player doesn't own

- **GIVEN** a synced roster without the goal's unit
- **WHEN** the user deletes that unit's Rank goal from its row menu
- **THEN** the request carries attainment `NotReached` and source `RowMenu`

#### Scenario: Deleting before the first sync

- **GIVEN** the player's roster was never synced
- **WHEN** the user deletes a goal from its row menu
- **THEN** the request carries attainment `Unknown` and source `RowMenu`

#### Scenario: Only characters were synced

- **GIVEN** a first sync that brought the player's characters but not their Machines of War
- **WHEN** the user deletes a Machine of War's Unlock goal
- **THEN** the request carries attainment `Unknown`
