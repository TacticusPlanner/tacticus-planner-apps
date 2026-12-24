## ADDED Requirements

### Requirement: Planning Settings offers the raid settings

The Planning Settings dialog SHALL offer the account's raid settings (`plan-raid-settings`):

- Raid order, a choice between By priority and Combined, with a hint for the chosen one;
- Fewer raids and Raidable only, each a labelled switch with a hint. Raidable only's hint SHALL say that it leaves out battles with fewer than 3 medals from every plan and date, and that a goal with no raidable location shows as blocked;
- Raid locations, a table of checkboxes with one row per upgrade rarity and one for shards, and one column per campaign type (Elite, Extremis, Standard, Mirror, Normal, Early). It SHALL be closed by default, its summary SHALL say how many types are left out, and it SHALL offer to allow everything again while something is left out.

A change SHALL save immediately, like the dialog's other values, and SHALL keep a change made just before it. When saving fails, the dialog SHALL show its existing error.

#### Scenario: Turning Raidable only on from Goals

- **WHEN** the player opens Planning Settings on Plan > Goals and turns Raidable only on
- **THEN** goal dates are recalculated without manual battles

#### Scenario: Clearing a box

- **WHEN** the player opens Raid locations and clears Elite in the Common row
- **THEN** the summary says 1 type is left out, and Common materials are no longer farmed at Elite battles in any plan

#### Scenario: Two quick changes

- **WHEN** the player changes daily energy and turns a switch on straight after
- **THEN** both values are saved

#### Scenario: Save fails

- **WHEN** saving a switch or the raid order fails
- **THEN** the dialog shows its error and the control returns to the stored value, which the plans keep following
