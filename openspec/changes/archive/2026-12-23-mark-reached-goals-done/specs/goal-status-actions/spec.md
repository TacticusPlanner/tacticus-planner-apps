## ADDED Requirements

### Requirement: A reached goal can be marked done

A goal whose computed attainment is Reached and whose stored status is Active or Paused SHALL offer **Mark done** in its "⋯" row-actions menu, on desktop and mobile alike, beside its Delete. No other goal's menu SHALL offer it. Mark done SHALL set that goal's status to Completed in one status request carrying only that goal, with no prerequisite cascade and no confirmation. The item SHALL be disabled while a request for the goal is in flight. When the request succeeds the goal SHALL leave the Goals page (see `goals-navigation`) and no success toast is shown; when it fails the goal SHALL stay and one error SHALL be shown.

#### Scenario: Marking a reached goal done

- **GIVEN** an Active goal whose target is reached
- **WHEN** the user picks Mark done from its row menu
- **THEN** one request sets that goal to Completed, and the goal leaves the list without a confirmation

#### Scenario: A reached Paused goal

- **GIVEN** a Paused goal whose target is reached
- **WHEN** its row menu is opened
- **THEN** it lists Mark done and Delete, and neither Pause nor Resume

#### Scenario: An unreached goal has no Mark done

- **GIVEN** an Active goal that has not reached its target
- **WHEN** its row menu is opened
- **THEN** it does not list Mark done

#### Scenario: Prerequisites are left alone

- **GIVEN** reached goal B lists Active goal A in its `dependsOn`
- **WHEN** the user marks B done
- **THEN** the request carries B only and A's status is unchanged
