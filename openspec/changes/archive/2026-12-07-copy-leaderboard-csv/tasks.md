## 1. Copy as CSV

- [x] 1.1 Move `csvCell`/`csvText` to `shared/lib/csv`, add `csvLines` (no byte-order mark) for the clipboard; the data export reuses them.
- [x] 1.2 `laneLeaderboardCsv` and `crossLaneLeaderboardCsv` in the leaderboard model, with the localized text hook and the copy-with-toast hook.
- [x] 1.3 Copy as CSV button at the end of `LeaderboardControls`, wired on the lane and cross-lane leaderboards with the shown rows; copy in every locale.
- [x] 1.4 Tests: CSV builders, lane leaderboard copy and disabled state, cross-lane copy following the header sort.
