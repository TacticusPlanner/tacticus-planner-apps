## Why

The master table says how many objectives a unit meets in each event, not which ones, so a player has to open every
event to find out. It also can't show how the newest characters fit, which is what players ask before a character
arrives (REQ-332, apps#1152).

## What Changes

- In the All and Unlocked unit sets, each event's cell shows the objectives per lane, as the event's own leaderboard
  does: one line of icons per lane that allows the unit, faded when the unit doesn't meet the objective.
- Filters gains a "New in 1.45" switch that lists only the characters the current game version added, kept in the URL
  as `new=1`. It is hidden while the version added none.
- The phone list shows its first 10 units, then "Show all", as the leaderboards do: the icon lines make a card ~400px
  tall.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-master-table`: objectives per lane in the cells, the new characters filter, the capped phone list.

## Impact

- `entities/legendary-event` (master table cells), `pages/legendary-events` (master table), `game-catalog` (an optional
  character field). No storage or route change.
- The API half is `serve-character-added-version` in `tacticus-planner-api`. Either can ship first.
