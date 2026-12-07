## Why

Players who keep their Legendary Event notes in a spreadsheet still open V1 to copy the leaderboard: V1's points table had "Copy to clipboard" (name, rarity, rank, points as CSV), and V2's Eligibility leaderboard has no copy or export (UserJot: [Copy Legendary Event leaderboards as CSV](https://tacticusplanner.userjot.com/feedback/p/copy-legendary-event-leaderboards-as-csv), REQ-274, issue #988).

## What Changes

- The lane leaderboards and the Overview's cross-lane leaderboard get a **Copy as CSV** button at the end of their controls bar (an icon button on phones, so the row doesn't wrap). It copies the rows as shown (search, filters, Deduct scored points and the table's header sort applied) to the clipboard, with a toast saying it worked or didn't. It is disabled while no row is shown.
- A lane's CSV has the table's columns: unit, progression, rank, one true/false column per objective, the shown points figure, the objectives count, and the estimated clears when that column is shown.
- The cross-lane CSV has unit, progression, rank, the shown figure on each shown lane (blank where the lane disallows the unit), their total, and each shown lane's met objectives.
- The CSV cell helpers move from the data export widget to `shared/lib` so both use them; the clipboard text has no byte-order mark.

## Capabilities

### Modified Capabilities

- `legendary-event-eligibility`: the leaderboards can be copied as CSV.

## Impact

- `apps/web`: `pages/legendary-events` (leaderboard CSV model, controls, lane and cross-lane leaderboards), `shared/lib/csv` (moved from `widgets/data-export`), `entities/legendary-event` public API (`crossLaneTotal`), and `leaderboard.csv.*` copy in every locale. No API change.
