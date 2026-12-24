## MODIFIED Requirements

### Requirement: Creating and editing a project uses a form dialog

The list route SHALL provide a "Create project" affordance and, on each project row, an "Edit" action. Both SHALL open the same form (name, description, color, for a non-Default project Related to — see `project-event-target` — and Raid order, see `project-raid-order`) in a form-width dialog (centered at or above 768px, a bottom sheet below) — "Create project" with empty fields except the color and Raid order set to Same as account, "Edit" pre-filled with that row's project. The dialog SHALL end with Cancel and the primary action (Create project or Save project). Submitting the form SHALL save the change and close the dialog without navigating away from the current route; Cancel SHALL close it without saving. The Projects page SHALL be the only surface offering a Create project action; the Legendary Event plan wizard MAY create a project with an event target as part of the plan it creates.

#### Scenario: Creating a project

- **WHEN** the user activates "Create project", fills in a name in the opened dialog, and submits
- **THEN** the new project appears as a row in the list and the dialog closes

#### Scenario: Editing a project

- **WHEN** the user activates "Edit" on a project row, changes its name in the opened dialog, and submits
- **THEN** the project row reflects the new name and the dialog closes

#### Scenario: A new project starts with an unused color

- **GIVEN** projects already using the red and blue presets
- **WHEN** the user opens "Create project"
- **THEN** the color field holds one of the other presets, never gray, picked once so it does not change while the form is open; the user can change or clear it

#### Scenario: Goals offers no project creation

- **WHEN** the user opens the Goals page at either breakpoint
- **THEN** no New project or Create project action is rendered there

#### Scenario: Raid order

- **WHEN** the user opens a project's form, picks Combined under Raid order and saves
- **THEN** the hint under the choice says what Combined does, and raid plans and goal dates follow the project's new order
