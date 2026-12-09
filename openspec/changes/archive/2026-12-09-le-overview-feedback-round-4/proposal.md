## Why

More phone feedback on the Legendary Event Overview (Dec 9 2026, after apps#1038): the objective roster chips are small, their average rank should count a team's worth (five) while the popover still lists seven, the popover should show the rank as its icon, opening a chip's popover the first time reloaded the whole page, and Back on a phone left the event instead of returning to the previous tab.

## What Changes

- Teams overview objective chips are larger (text and rank icon), their average rank counts the strongest five, and the popover lists the strongest seven with the average rank shown as its icon.
- The popover's unit chips suspend only the popover list while their names load, not the page.
- Event tabs push a history entry (in-page, so the scroll is kept); Back returns to the previous tab. Re-showing the selected tab replaces.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: tab history, Teams overview objective chips.

## Impact

`apps/web` Legendary Events page (use-lane-jump, Teams overview), its locales and tests.
