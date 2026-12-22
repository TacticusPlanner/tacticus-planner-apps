## ADDED Requirements

### Requirement: Planning Settings offers Raidable only

The Planning Settings dialog SHALL offer the "Raidable only" setting (`plan-raidable-only`) as a labelled switch, with a hint that says it leaves out battles with fewer than 3 medals from every plan and date, and that a goal with no raidable location shows as blocked. A change SHALL save immediately, like the dialog's other values, and SHALL keep a change to daily energy or XP-book rarity made just before it. When saving fails, the dialog SHALL show its existing error.

#### Scenario: Turning it on from Goals

- **WHEN** the player opens Planning Settings on Plan > Goals and turns the switch on
- **THEN** goal dates are recalculated without manual battles, and the "Raidable only" chip on Today is on

#### Scenario: Two quick changes

- **WHEN** the player changes daily energy and turns the switch on straight after
- **THEN** both values are saved

#### Scenario: Save fails

- **WHEN** saving the switch fails
- **THEN** the dialog shows its error, and the plans keep following the stored value
