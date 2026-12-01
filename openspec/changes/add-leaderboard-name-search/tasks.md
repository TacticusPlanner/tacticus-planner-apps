## 1. Name search

- [x] 1.1 `query` in the leaderboard state and filter input; `searchLeaderboard` matches with `matchesUnitSearch` (localized name, other names, faction word) before the shared filters.
- [x] 1.2 `noneMatchSearch` empty body with Clear search, checked before the filters' empty bodies.
- [x] 1.3 `SearchField` first in `LeaderboardControls`, wired on the lane and cross-lane leaderboards; copy in every locale.
- [x] 1.4 Tests: view-model search and empty-body order, lane and cross-lane leaderboard search.
