## Why

Severyn's fifth round of phone feedback on the Legendary Event pages (Dec 9 2026): Run status is crowded, the lane header repeats figures, the board's list controls and objective headings are hard to scan, "No team" fires on objectives no team could cover, team cards show objectives their members don't meet, and manual team reordering adds little. Severyn said "Start work on all points".

## What Changes

- Run status: points and shards as two tiles (now → end of run), no currency or chests rows; Oh So Close as a callout; the compact Reward outlook's explanation in an "i".
- Leaderboards: an "All" choice on phones; an "i" on how the list is ranked and that most points isn't the best investment.
- Progress on phones: What if and Edit marks open full-screen dialogs; the page grid is read-only.
- Notes: Go to Plan on Overview's notes; the notes head the Plan tab.
- Lane header: "18 battles" link on the name row; kill points move to the battle details.
- Roster potential: "Roster potential: up to battle D" as a link; the details open with the points left and the legend.
- Unit list size: Show all / Show best 7 / Collapse / Expand buttons at the end of the list.
- Objective headings in two short lines; "No team" as a dashed edge and red dot, only where a Suggest teams proposal covers the objective.
- Team cards: members five across as card chips (following the unit tile view), depth pill in the header, unmet objectives faint.
- Team order: manual reordering leaves the UI; a per-lane Sort (Run order default, Most points, Deepest battle, Most objectives, Weakest first), remembered per browser.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: event page tabs, Run status, lane overview, Overview notes, Event board, unit chip, unit list collapse.
- `legendary-event-teams`: team cards, team sort (reorder removed).
- `legendary-event-roster-potential`: the potential line and details order.
- `legendary-event-synced-progress`: phone Edit marks and What if dialogs.
- `legendary-event-eligibility`: leaderboard rank info.
- `legendary-event-battle-preview`: kill points in the battle header.
- `legendary-event-run-forecast`: Run status tiles.
- `legendary-event-reward-projection`: compact outlook explanation.

## Impact

apps/web Legendary Event page (Teams, Progress, Leaderboards, Overview, Plan, run tab), EventUnitChip card layout, en/de/es/fr `legendaryEvents` locales, a new `legendaryEvents.teamsSort` preference. No API change.
