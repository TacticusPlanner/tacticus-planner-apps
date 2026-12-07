## 1. Model

- [x] 1.1 Extract `cheapestFarmingNodes`, `farmingSpotOf` and `compareFarmingSpots` from the farming-spot summary; export `eventTier` from `entities/campaign-insight`.
- [x] 1.2 `buildEventTracks`: per event and tier, each needed resource at the track's cheapest node, the track's spot and goals, ranked by share then energy per item; added to `PlanFarmingInsights.eventTracks` (reached and all).

## 2. Page

- [x] 2.1 Plan › Campaign Events route, nav item and tour.
- [x] 2.2 Toolbar (project select, shared Locations control), Extremis / Standard tabs with counts, ranked list with material rows, empty / loading / error states.
- [x] 2.3 Links from Insights' "Best events to farm" and My Game › Campaign Events; copy in every locale.

## 3. Tests

- [x] 3.1 `buildEventTracks` (tier split, Challenge fold, cheapest node, ranking, empty tracks) and the view helpers.
- [x] 3.2 Page: ranking, row details, Standard tab, Reached empty state and Show all battles, no active goals, progress link; nav tests for the new Plan tab.
