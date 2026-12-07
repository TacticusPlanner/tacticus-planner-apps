## Context

Project cards read every figure from one global plan run (`useProjectCardOutlooks`). A run scoped to a project re-runs the whole plan, so a card cannot ask for a scoped run per project.

## Decisions

- **Energy** is the sum of the project's planned goals' estimated `energyTotal` from the global run's `estimates`, skipping blocked ones. That is how the plan's `energyTotal` is summed for a scope, so the card and Insights agree.
- **Upgrades** need a per-goal figure the run did not keep. The insights calc now records `upgradesToFarmByGoalId` for every planned goal, from the same net needs `totals.upgradesByRarity` sums for the scope. A card sums its goals' counts.
- **Day count** comes from the date, not from goal `days`, since the project date is the latest goal date pushed out by the Onslaught wait. It is the calendar days from today (`daysUntil`, moved from the Insights page to `shared/lib`), so the card and the Insights outlook it links to read the same number. A goal row's "in N days" counts farming days with today as day 1, one more than the calendar count; the card follows Insights, the page its link opens.
- **Insights link** uses `?project=<id>` and copies it into the shared selection once, then drops it, so the page's project select keeps owning the choice. The link's project applies from the first render, so no plan runs for the old selection first.
- **Home** keeps its two-line rows: the day count joins its "Done by", but the summary line and link stay on Plan > Projects. The Home row is one button, which cannot hold a link.

## Risks

- A goal in two projects counts in both cards, as it does in Insights for each project.
