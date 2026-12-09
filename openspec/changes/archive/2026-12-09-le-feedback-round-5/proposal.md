## Why

Severyn's phone feedback on the Legendary Event page (round 4, Dec 9 2026): the Run status card reads as a wall of words and numbers, the Teams tab mixes the board with a long leaderboard, the run tab carries the progress grids, the lane rule reads as plain text ("No Chaos"), the roster potential mini map takes space on every lane card, and the battle dialog hides its map behind a toggle on phones.

## What Changes

- Run status: icons instead of words (points, chests, shards, blackstone, the event's own currency from the datamine), compact progression icon for star targets, a one-row end-of-run column with the extras in an "i" popover, no synced time.
- Tabs: six tabs (Overview, Teams, Progress, Plan, run tab, Leaderboards). Progress holds the synced progress grids, Leaderboards the eligibility leaderboard; Teams links to Leaderboards. The tour follows.
- Teams: the Event board is headed "Teams"; each lane's rule shows as the shared allowed factions chip.
- Roster potential: the lane card shows only the clickable "Roster reaches battle N" line, which opens the map, details and legend in a popover / sheet.
- Battle info dialog: the map is always shown and centred on phones.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: event page tabs, Run status, tours, Teams tab.
- `legendary-event-roster-potential`: the mini map moves into a details popover / sheet.
- `legendary-event-battle-preview`: the mobile map is always shown.

## Impact

apps/web legendary-events page, battle-preview widget, game-catalog icon helper (`legendaryEventCurrencyIcon`), en/de/es/fr `legendaryEvents` locales.
