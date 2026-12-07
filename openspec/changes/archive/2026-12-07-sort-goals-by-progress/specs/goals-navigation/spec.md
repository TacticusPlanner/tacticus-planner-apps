## RENAMED Requirements

- FROM: `### Requirement: Goals sorts by priority, finish date or duration`
- TO: `### Requirement: Goals sorts by priority, finish date, raid duration or progress`

## MODIFIED Requirements

### Requirement: The Goals page is the single goals list and plan

The Plan section SHALL have one goals page, **Goals** at `/plan/goals`, replacing both the former All Goals page and the former Global Plan page. Goals SHALL list goals in canonical global priority order by default and SHALL offer only the Sort options in "Goals sorts by priority, finish date, raid duration or progress". Wherever another requirement in the specs says "Overview", "Goals Overview", "All Goals", or "Global Plan" for this page, it means Goals. The Plan section's child pages are Goals, Projects, Insights, Schedule, and Event shop, in that order.

#### Scenario: Plan tabs

- **WHEN** the Plan section's child-page picker renders
- **THEN** it lists Goals, Projects, Insights, Schedule, and Event shop, and no Global Plan or All Goals entry

#### Scenario: Sort offers two orders

- **WHEN** the user opens Goals for the first time on a device
- **THEN** the controls offer status, Type, project-membership filters, Group by and a Sort reading Priority, with Finish date, Quickest to finish and Closest to done as its other options

### Requirement: Goals sorts by priority, finish date, raid duration or progress

Goals SHALL offer **Sort** in the toolbar's View slot after Group by: a labelled select (`app-page-layout`) with Priority (the account-wide priority order, the default), Finish date (the estimated finish date in the plan, soonest first; goals without an estimate last, in priority order), Quickest to finish (the days of raids each goal needs once it starts getting energy, its first raid day through its done day, shortest first; goals with no raids or no estimate last, in priority order) and Closest to done (the progress percentage each goal shows, highest first; goals already reached and goals that show no percentage last, in priority order; equal percentages keep priority order). The choice SHALL be remembered per device.

Group by SHALL follow the sort: groups appear in the order of their first goal in the sorted list, and goals inside a group keep the sorted order. Grouping SHALL NOT reorder goals by goal type.

Goals can be dragged only in priority order. While Sort is not Priority:

- drag handles, the row menu's move items and the mobile Reorder toggle SHALL be unavailable, and leaving Priority SHALL end reorder mode;
- while goals are listed, a notice above the list SHALL name the sort in effect (finish date, quickest to finish or closest to done) and say that goals therefore cannot be dragged to change their priority, with a **Sort by priority** action that sets Sort to Priority.

A stored grouping value that is no longer offered SHALL fall back to None.

#### Scenario: Finish date order

- **GIVEN** goals A (priority 1, finishing in 30 days), B (priority 2, finishing in 5 days) and C (priority 3, no estimate)
- **WHEN** the user sets Sort to Finish date
- **THEN** the list reads B, A, C and the choice is kept on the next visit from this device

#### Scenario: Duration order

- **GIVEN** goals A (priority 1, raided from day 1 to day 9), B (priority 2, raided from day 10 to day 11) and C (priority 3, needing no raids)
- **WHEN** the user sets Sort to Quickest to finish
- **THEN** the list reads B (2 days), A (9 days), C, and drag handles are unavailable

#### Scenario: Closest to done order

- **GIVEN** goals A (priority 1, 20%), B (priority 2, reached), C (priority 3, 80%), D (priority 4, no percentage) and E (priority 5, 20%)
- **WHEN** the user sets Sort to Closest to done
- **THEN** the list reads C, A, E, B, D, and the notice above it says goals are sorted by closest to done

#### Scenario: Type groups follow the sort

- **GIVEN** Group by Type and a priority order whose first goal is an Ability goal, then an Upgrade, a Rank and an Ascension goal
- **WHEN** Goals renders with Sort Priority
- **THEN** the groups read Ability, Upgrade, Rank, Ascension, each holding its goals in priority order

#### Scenario: The notice restores reordering

- **GIVEN** Sort is Finish date
- **WHEN** the user presses Sort by priority in the notice above the list
- **THEN** Sort reads Priority, the notice goes away and drag handles return
