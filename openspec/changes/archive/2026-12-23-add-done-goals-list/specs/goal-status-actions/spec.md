## ADDED Requirements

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
