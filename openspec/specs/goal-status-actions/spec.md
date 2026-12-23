# goal-status-actions Specification

## Purpose

How a user pauses or resumes one goal from the goals list: the pause/resume action in each goal row's menu and the prerequisite cascade it triggers. Desktop and mobile render the same row-actions control (`GoalRowActions`). Bulk status changes are owned by `goal-bulk-actions`.

## Requirements

### Requirement: Pausing or resuming a goal cascades to its prerequisites

Using a goal's row-menu Pause SHALL also pause every goal listed in its `dependsOn` set, except a prerequisite that appears in another goal's `dependsOn` set as well — a prerequisite shared by more than one dependent SHALL be left at its current status, since pausing it could stall a sibling goal that is still active. Using a goal's row-menu Resume SHALL resume every goal listed in its `dependsOn` set unconditionally, with no shared-prerequisite exception, since resuming a prerequisite never stalls another dependent. In both directions, a prerequisite whose own status is `Completed` or `Archived` SHALL be excluded from the cascade entirely — the cascade SHALL NOT transition a finished prerequisite back to `Active` or `Paused`, since a goal the player has already completed or archived is done, regardless of what a dependent's own pause/resume does. The acting goal and its cascade targets SHALL be sent in one status request, which is atomic: either every goal in it transitions or none does; a rejection SHALL revert every optimistically updated row and show one error naming the conflicting goal. The cascade applies only to the single-goal row-menu action; it SHALL NOT apply to the selection-based bulk Pause/Resume of `goal-bulk-actions`, which acts on exactly the selected goals.

#### Scenario: Pausing a goal pauses its sole prerequisite

- **GIVEN** goal B lists goal A in its `dependsOn`, and no other goal lists goal A
- **WHEN** the user pauses goal B via its row menu
- **THEN** goal A is also paused, and exactly one request carrying B and A is issued

#### Scenario: Pausing a goal does not pause a prerequisite shared by another active goal

- **GIVEN** goals B and C both list goal A in their `dependsOn`, and goal C is `Active`
- **WHEN** the user pauses goal B via its row menu
- **THEN** goal A's status is unchanged, since goal C still depends on it

#### Scenario: Resuming a goal resumes a shared prerequisite

- **GIVEN** goals B and C both list goal A in their `dependsOn`, goal A is `Paused`, and goal B is `Paused`
- **WHEN** the user resumes goal B via its row menu
- **THEN** goal A is also resumed, regardless of goal C also depending on it

#### Scenario: A completed prerequisite is never reopened by a cascade

- **GIVEN** goal B lists goal A in its `dependsOn`, and goal A has status `Completed`
- **WHEN** the user pauses or resumes goal B via its row menu
- **THEN** goal A's status is unchanged — the cascade does not transition it to `Paused` or `Active`

#### Scenario: An archived prerequisite is never reopened by a cascade

- **GIVEN** goal B lists goal A in its `dependsOn`, and goal A has status `Archived`
- **WHEN** the user pauses or resumes goal B via its row menu
- **THEN** goal A's status is unchanged — the cascade does not transition it to `Paused` or `Active`

#### Scenario: A rejected cascade changes nothing

- **GIVEN** goal B lists Paused goal A in its `dependsOn`, and another in-flight goal now holds A's slot
- **WHEN** the user resumes goal B via its row menu
- **THEN** neither B nor A is resumed, both rows show Paused, and one error names A and the goal holding its slot

### Requirement: Pause and resume live in the row menu

Every goal row that has not reached its target SHALL offer a pause or resume item in its "⋯" row-actions menu, on desktop and mobile alike: an Active goal's menu SHALL offer Pause, and a Paused goal's menu SHALL offer Resume. A Completed or Archived goal's menu SHALL offer neither, since neither status accepts a pause/resume transition. A goal whose computed attainment is Reached SHALL offer neither, whatever its stored status; its stored status is not changed by being Reached. The item SHALL be disabled while a request for that goal is in flight.

#### Scenario: An Active goal's menu offers Pause

- **GIVEN** a goal has status `Active` and has not reached its target
- **WHEN** its row menu is opened
- **THEN** it lists Pause and not Resume

#### Scenario: A Paused goal's menu offers Resume

- **GIVEN** a goal has status `Paused` and has not reached its target
- **WHEN** its row menu is opened
- **THEN** it lists Resume and not Pause

#### Scenario: A Reached goal's menu offers neither

- **GIVEN** a goal has status `Active` or `Paused` and its computed attainment is Reached
- **WHEN** its row menu is opened on desktop or mobile
- **THEN** it lists neither Pause nor Resume, and the goal's stored status is unchanged

### Requirement: Unarchiving respects the per-type goal cap

Moving goals out of Archived SHALL first count the loaded non-archived goals of each restored goal's type plus the restored goals. When a type would pass 200, no request is sent and one translated toast names the type and the cap. A `goalLimitReached` from the API SHALL read as translated copy in the status-failure toast.

#### Scenario: Restoring past the cap

- **WHEN** the account has 200 non-archived Rank goals and the user unarchives a Rank goal
- **THEN** no request is sent and a toast says the account already has 200 Rank goals, including done ones

### Requirement: A reached goal can be marked done

A goal whose computed attainment is Reached and whose stored status is Active or Paused SHALL offer **Mark done** in its "⋯" row-actions menu, on desktop and mobile alike, and in its card's footer, beside its Delete in both. No other goal SHALL offer it. Mark done SHALL set that goal's status to Completed in one status request carrying only that goal, with no prerequisite cascade and no confirmation, since its toast can undo it (see "Mark done can be undone"). The item and the button SHALL be disabled while a request for the goal is in flight. When the request succeeds the goal SHALL move to the Done status (see `goals-navigation`); when it fails the goal SHALL stay and one error SHALL be shown.

#### Scenario: Marking a reached goal done

- **GIVEN** an Active goal whose target is reached
- **WHEN** the user picks Mark done from its row menu
- **THEN** one request sets that goal to Completed, and the goal leaves the list without a confirmation

#### Scenario: Marking done from the card

- **GIVEN** the list renders as cards and an Active goal's target is reached
- **WHEN** the user activates Mark done in the card's footer
- **THEN** one request sets that goal to Completed, and the Undo toast shows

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

Every successful Mark done, from a row menu, a card, the select bar or Mark all done, SHALL show one toast with the number of goals marked done and an **Undo** action, for 10 seconds. Undo SHALL give each of those goals the status it had before, then its earlier place in the account-wide goal order: right after the nearest goal that was ahead of it and is still in the order. Goals moved or added since SHALL keep their places. A goal deleted since SHALL be left out, and the others still come back. One toast SHALL then say how many goals are back.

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
- **THEN** B's request is sent after A's finishes, with the new order revision, and both goals move to Done without an error

### Requirement: A done goal can be reopened

A goal with status Completed SHALL offer **Reopen** in its "⋯" row-actions menu, on desktop and mobile alike, beside its Delete, and neither Pause, Resume nor Mark done. Its row or card SHALL read "Done", in the look of a Reached one, whatever its computed attainment, and SHALL show no blocked indicator. Reopen SHALL set the goal to Active in one status request with no confirmation and no prerequisite cascade; the goal SHALL take the last place in the account-wide goal order, leave the Done list, and one toast SHALL say it is back on the list. When the request fails the goal SHALL stay and one error SHALL be shown.

#### Scenario: Reopening a done goal

- **GIVEN** the Done status lists goal A
- **WHEN** the user picks Reopen from A's row menu
- **THEN** one request sets A to Active, A leaves the Done list, and it is last in the goal order

#### Scenario: Materials spent since

- **GIVEN** an Upgrade goal was marked done and its materials have been spent since
- **WHEN** the Done status lists it
- **THEN** its row reads "Done" and shows no progress or blocked indicator

#### Scenario: Deleting a done goal

- **WHEN** the user picks Delete from a done goal's row menu
- **THEN** the goal is deleted without a confirmation and no longer counts toward the limit of goals per type
