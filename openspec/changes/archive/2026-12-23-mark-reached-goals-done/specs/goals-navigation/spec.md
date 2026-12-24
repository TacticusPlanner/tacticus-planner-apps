## ADDED Requirements

### Requirement: Mark all done on the Reached status

While the status filter is "Reached", the toolbar's Find slot SHALL offer **Mark all done**, on desktop and mobile, with a count badge of the goals it would act on; no other status shows it. It SHALL act on every reached Active or Paused goal the current filters show, including those in collapsed groups, and SHALL be disabled when there is none, while goals load, and while its request runs. Activating it SHALL set all of them to Completed in one request, with no confirmation, because its toast offers Undo (see `goal-status-actions`), and SHALL move keyboard focus to the goals list.

#### Scenario: Marking every reached goal done

- **GIVEN** the status filter is "Reached" and shows 2 goals
- **WHEN** the user activates Mark all done
- **THEN** one request sets both goals to Completed, the list shows its filtered-empty state, and a toast says 2 goals are marked done and offers Undo

#### Scenario: Only the goals in view

- **GIVEN** project A is selected, the status filter is "Reached", and another project holds a reached goal
- **WHEN** the user activates Mark all done
- **THEN** only project A's reached goals are marked done

#### Scenario: Not offered on other statuses

- **WHEN** the status filter is any value other than "Reached"
- **THEN** the toolbar shows no Mark all done

## MODIFIED Requirements

### Requirement: Shared status filter control

Goals SHALL present the status filter — All statuses, Unfulfilled, Reached, Blocked, Active, Paused — as a single select control defaulting to All statuses, whether or not a project scope is selected. The control SHALL carry the accessible name "Goal status filter". "All statuses" SHALL list every Active and Paused goal in scope regardless of attainment, and is labelled so it is not confused with the project scope's "All goals". There SHALL be no "Archived" option. A Completed goal (one marked done, see `goal-status-actions`) SHALL be off the Goals page as an archived one is: no status lists it, and no status or project count includes it. Each option except Blocked SHALL show its count of matching goals within the current project scope. The Reached option lists Reached goals in the same list presentation as every other option; Reached goals SHALL NOT be omitted from any option they otherwise match (see `goal-list-layout` for how a Reached row renders).

#### Scenario: Status filter defaults to All statuses

- **WHEN** the user opens Goals, with or without a project scope
- **THEN** the status filter shows "All statuses" as the selected value and the goal list shows every Active and Paused goal in that scope, reached or not

#### Scenario: Selecting a status filters the goal list

- **WHEN** the user selects "Reached" from the status filter
- **THEN** the goal list updates to show only Reached goals, and the control retains the selected value

#### Scenario: No Archived option

- **WHEN** the user opens the status filter
- **THEN** the options are All statuses, Unfulfilled, Reached, Blocked, Active and Paused, and no "Archived" option is offered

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
- **THEN** only the Active goal is listed, All statuses shows a count of 1 and Reached a count of 0

#### Scenario: Every goal is done

- **GIVEN** every non-archived goal has status `Completed`
- **WHEN** the user opens Goals
- **THEN** the page's empty state says "All goals done", not "No goals yet"

#### Scenario: Every goal of the scoped project is done

- **GIVEN** the page is scoped to a project whose goals all have status `Completed`
- **WHEN** Goals renders
- **THEN** its empty state says "All goals in this project are done", not that the project has no goals yet
