# planning-settings-access Specification

## Purpose

Makes the same persisted Planning Settings available where users review their goals and execute daily raids, without creating separate settings values.

## Requirements

### Requirement: Raids exposes shared Planning Settings

Dailies > Raids (the Today page) SHALL provide a visible Planning Settings action at mobile and desktop widths as the page's one "Settings" button at the right end of the page header's title row (labelled "Settings" with the settings icon on desktop; an icon button with the accessible name "Settings" on mobile). Plan > Schedule SHALL provide the same action as its page header's Settings button. Activating either SHALL open the same configuration available from Plan > Goals (`/plan/goals`). Saving from any surface SHALL update one persisted setting and affect subsequent raids and broader plan estimates.

#### Scenario: Today and Raids Plan entry

- **WHEN** a user visits Dailies > Raids or Plan > Schedule at either breakpoint
- **THEN** a keyboard-operable, accessibly named Planning Settings action is present without leaving that section (on Dailies > Raids, the header's Settings button)

#### Scenario: One setting across surfaces

- **WHEN** a user changes daily energy from Raids or Schedule and later opens Planning Settings on Plan > Goals
- **THEN** the saved value is shown there and both raids and broader estimates use it

### Requirement: Setting copy describes its scope

The Planning Settings dialog SHALL explain that the configured daily energy affects both daily raid planning and broader goal estimates, not only the current page.

#### Scenario: Opened from Raids

- **WHEN** the dialog opens from Dailies > Raids
- **THEN** its description accurately names the setting's cross-surface effect and does not imply a Raids-only override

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
