## MODIFIED Requirements

### Requirement: Shared status filter control

Goals SHALL present the status filter — All statuses, Unfulfilled, Reached, Blocked, Active, Paused, Done — as a single select control defaulting to All statuses, whether or not a project scope is selected. The control SHALL carry the accessible name "Goal status filter". "All statuses" SHALL list every Active and Paused goal in scope regardless of attainment, and is labelled so it is not confused with the project scope's "All goals". There SHALL be no "Archived" option. A Completed goal (one marked done, see `goal-status-actions`) SHALL be listed under Done only, most recently changed first: no other status lists it, and no other status count and no project count includes it. Each option except Blocked SHALL show its count of matching goals within the current project scope. The Reached option lists Reached goals in the same list presentation as every other option; Reached goals SHALL NOT be omitted from any option they otherwise match (see `goal-list-layout` for how a Reached row renders).

#### Scenario: Status filter defaults to All statuses

- **WHEN** the user opens Goals, with or without a project scope
- **THEN** the status filter shows "All statuses" as the selected value and the goal list shows every Active and Paused goal in that scope, reached or not

#### Scenario: Selecting a status filters the goal list

- **WHEN** the user selects "Reached" from the status filter
- **THEN** the goal list updates to show only Reached goals, and the control retains the selected value

#### Scenario: No Archived option

- **WHEN** the user opens the status filter
- **THEN** the options are All statuses, Unfulfilled, Reached, Blocked, Active, Paused and Done, and no "Archived" option is offered

#### Scenario: All statuses shows reached and unreached goals together

- **GIVEN** an Active unfulfilled goal, a Paused goal, and a reached goal
- **WHEN** the user selects "All statuses" from the status filter
- **THEN** all three goals are listed, the option shows a count of 3, and the URL carries `status=all`

#### Scenario: Counts follow the scope

- **GIVEN** project B is selected and has 5 unfulfilled goals out of the account's 16
- **WHEN** the status filter's options render
- **THEN** Unfulfilled shows 5, not 16

#### Scenario: A goal marked done is off the page

- **GIVEN** one unreached Active goal and one goal with status `Completed`
- **WHEN** the user opens Goals
- **THEN** only the Active goal is listed, All statuses shows a count of 1, Reached a count of 0 and Done a count of 1

#### Scenario: Every goal is done

- **GIVEN** every non-archived goal has status `Completed`
- **WHEN** the user opens Goals
- **THEN** the page's empty state says "All goals done", not "No goals yet", and offers **Show done goals**, which selects Done

#### Scenario: Every goal of the scoped project is done

- **GIVEN** the page is scoped to a project whose goals all have status `Completed`
- **WHEN** Goals renders
- **THEN** its empty state says "All goals in this project are done", not that the project has no goals yet, and offers Show done goals
