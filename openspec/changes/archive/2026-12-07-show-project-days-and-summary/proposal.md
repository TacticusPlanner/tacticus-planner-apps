## Why

The V2 survey (rows 14 and 191) asked how long a project will take and what it still needs. Project cards on Home and Plan > Projects show "Done by Dec 26", which players then count out in days themselves, and the project's missing energy and upgrades only show on Plan > Insights after picking the project there.

## What Changes

- **Days next to the date.** Every live project card's "Done by <date>" reads "Done by Dec 26 (in 19 days)" ("(today)" on the day), the calendar days Insights' Plan outlook counts to the same date, on Plan > Projects and Home's Your projects.
- **Summary line on Plan > Projects.** Under a live card's status line, one line gives the energy and upgrades left on the project's goals ("12,400 energy · 86 upgrades to farm", or "Nothing left to farm") from the one global run, with a "Project summary" link that opens Insights on that project. This replaces the old rule that a card shows no per-project energy: the figure is the project's goals' share of the global run, the same total Insights shows with the project selected.
- **Insights opens from a link.** `/plan/insights?project=<id>` makes that project the shared, remembered selection and drops the parameter.
- XP books stay out of the summary: they are not planned anywhere yet (the XP income roadmap item).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-management`: the card's "Done by" carries its day count; the summary line and its link.
- `plan-completion-outlook`: a project card's date carries its day count.
- `goals-navigation`: a `?project=` link opens Insights on that project and sets the shared selection.

## Impact

- `apps/web`: `features/goal-planning` (per-goal upgrade count in the plan insights result, the card's energy and upgrades), `features/project-management` (status text and line), `entities/project` (`useLinkedSelectedProjectId`, `projectScopedPath`), `pages/goals` Insights, `shared/lib` (`daysUntil`, moved from the Insights page so the cards and Insights share it). Strings in en, de, es and fr. No API change.
