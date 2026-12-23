## ADDED Requirements

### Requirement: A reached goal can be marked done

A goal whose computed attainment is Reached and whose stored status is Active or Paused SHALL offer **Mark done** in its "⋯" row-actions menu, on desktop and mobile alike, beside its Delete. No other goal's menu SHALL offer it. Mark done SHALL set that goal's status to Completed in one status request carrying only that goal, with no prerequisite cascade and no confirmation, since its toast can undo it (see "Mark done can be undone"). The item SHALL be disabled while a request for the goal is in flight. When the request succeeds the goal SHALL leave the Goals page (see `goals-navigation`); when it fails the goal SHALL stay and one error SHALL be shown.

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

### Requirement: Mark done can be undone

Every successful Mark done, from a row menu, the select bar or Mark all done, SHALL show one toast with the number of goals marked done and an **Undo** action, for 10 seconds. Undo SHALL give each of those goals the status it had before, then its earlier place in the account-wide goal order: right after the nearest goal that was ahead of it and is still in the order. Goals moved or added since SHALL keep their places. One toast SHALL then say how many goals are back.

#### Scenario: Undoing Mark done

- **GIVEN** the order A (Active), B (Paused), C and the user marks A and B done
- **WHEN** the user activates Undo in the toast
- **THEN** A is Active and B is Paused again, the order is A, B, C, and a toast says 2 goals are back on the list

#### Scenario: Failed Mark done

- **WHEN** the request that marks a goal done fails
- **THEN** one error toast shows and no Undo is offered

### Requirement: Requests that change the goal order run one at a time

Marking done, Undo, archiving, unarchiving and deleting goals SHALL be sent one after another, each status request carrying the order revision the one before it left. A goal's row SHALL show its action as pending from the moment the user picks it.

#### Scenario: Two goals marked done quickly

- **GIVEN** the user marks goal A done
- **WHEN** the user marks goal B done before A's response arrives
- **THEN** B's request is sent after A's finishes, with the new order revision, and both goals leave the page without an error
