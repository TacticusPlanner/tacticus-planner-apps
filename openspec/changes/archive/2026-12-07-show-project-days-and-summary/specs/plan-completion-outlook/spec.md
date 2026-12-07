## MODIFIED Requirements

### Requirement: The projected completion date is shown formatted, labeled, and with its exclusions

Every surface showing a project's projected completion date — the Insights
summary and the projects list row — SHALL render it with the same localized
short-date formatting the Goals list uses for a goal's Done By date, including
that list's UTC-safe parsing, rather than the estimate's raw `YYYY-MM-DD` value.
That formatting SHALL be shared rather than reimplemented per surface, and SHALL
live where a feature-layer surface can consume it without importing from a page.

When any of the project's goals are excluded from the date, the excluded count
SHALL be shown wherever the date would be shown, whether or not a date is
present; a date SHALL NOT appear on its own when the count is above zero.

When no date can be reported, the Insights summary SHALL show its existing
unknown placeholder alongside the exclusion information. A project card SHALL
show "No date" with the not-estimated count instead.

Every live project card (Projects page and Home's Your projects) SHALL show its
date with the calendar days to it ("Done by Dec 26 (in 19 days)", "(today)" on
the day), the same count the Insights outlook shows for that project. The date is
read from the one global run: the latest estimated finish among the
project's planned goals, pushed out (never created) by the plan's Onslaught
token wait, the same figure a run scoped to that project reports. The
not-estimated count beside it is the project's planned goals with no date
("Done by Dec 26 (in 19 days) · 1 not estimated"). Archived cards show no date. The Goals
page, scoped to a project or not, SHALL NOT render a project-level completion
date.

#### Scenario: Formatting matches the goal rows

- **GIVEN** a project whose latest estimable goal completes on October 11
- **WHEN** the Insights summary and the projects list row render the projected
  completion date
- **THEN** each shows the same localized short date that goal's own row shows,
  not a raw `2026-10-11`

#### Scenario: Exclusions travel with the date

- **GIVEN** a project with one Blocked goal and a date derived from the rest
- **WHEN** either surface renders that date
- **THEN** it also states that one goal is excluded from it

#### Scenario: Nothing estimable, on Insights

- **GIVEN** a project whose every goal is Blocked
- **WHEN** the Insights summary renders
- **THEN** it shows the unknown placeholder together with the exclusion
  information, and no date

#### Scenario: Nothing estimable, on the project surfaces

- **GIVEN** the same project
- **WHEN** its project card renders
- **THEN** it shows "No date" with the not-estimated count

#### Scenario: Every live card shows its own date

- **GIVEN** the Default project and a custom project, both with estimable goals
- **WHEN** the Projects page renders
- **THEN** each card shows its own "Done by" date from the one global run

#### Scenario: Scoped Goals carries no project date

- **WHEN** the Goals page renders scoped to a project
- **THEN** no project-level completion date or exclusion count is rendered above or beside the list

#### Scenario: The card counts the days to its date

- **GIVEN** today is Dec 7 and a project's latest goal is done on Dec 26
- **WHEN** its card renders on the Projects page or Home
- **THEN** it shows "Done by Dec 26 (in 19 days)", the count Insights shows for that project
