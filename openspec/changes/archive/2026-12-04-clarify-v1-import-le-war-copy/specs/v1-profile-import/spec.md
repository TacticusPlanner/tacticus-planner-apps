## MODIFIED Requirements

### Requirement: The import dialog takes V1 credentials and a part selection

The dialog SHALL accept a V1 username and password and SHALL let the user
choose which parts of the V1 profile to import, including **Legendary Event
plans** (the API's `legendaryEventPlans` part) and **Teams** (the API's `teams`
part), each with a description of what it brings. V1 credentials SHALL be used
for the import only and SHALL NOT be retained after the dialog closes.

#### Scenario: Reopening the dialog presents empty credentials

- **GIVEN** the user submitted an import and closed the dialog
- **WHEN** the dialog is reopened
- **THEN** the password field is empty

#### Scenario: No part selected prevents submission

- **WHEN** the user clears every part from the selection
- **THEN** the dialog's submit control is unavailable

#### Scenario: Legendary Event teams is a selectable part

- **WHEN** the dialog opens from the account page or from onboarding
- **THEN** a "Legendary Event plans" part is listed with the other parts, unchecked on the account page and checked in onboarding, and its description names hand-built teams, notes, per-run mission and pack inputs, and Maybe clear / Stop here marks for the events the planner knows, and says cleared battles come from the Tacticus API sync rather than from V1

#### Scenario: Teams is a selectable part

- **WHEN** the dialog opens from the account page or from onboarding
- **THEN** a "Teams" part is listed after "Legendary Event plans", unchecked on the account page and checked in onboarding, and its description names V1's Teams page, the limit of 50, the War Offense and War Defense modes, that existing teams are kept, and that V1's deployed-units list and War Defense slot picks are not imported
