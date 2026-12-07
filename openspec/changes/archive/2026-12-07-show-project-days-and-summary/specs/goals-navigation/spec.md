## ADDED Requirements

### Requirement: A link opens Insights on one project

`/plan/insights?project=<id>` (a project card's "Project summary") SHALL open Insights with that project applied from the first render, make it the shared, remembered selection ("Project-aware pages share one remembered project selection"), and then drop the parameter from the URL by replacing the history entry, so the page's project selector owns the choice from then on. A linked project that is unknown or archived SHALL apply as "All goals", as a remembered one does.

#### Scenario: A project card's link opens Insights on that project

- **GIVEN** Insights last had project A selected
- **WHEN** the user follows project B's "Project summary" link
- **THEN** Insights shows project B selected, the URL reads `/plan/insights`, and Schedule and Dailies now show project B too

#### Scenario: A link to an archived project

- **WHEN** the user opens `/plan/insights?project=<id>` for an archived project
- **THEN** Insights shows "All goals"
