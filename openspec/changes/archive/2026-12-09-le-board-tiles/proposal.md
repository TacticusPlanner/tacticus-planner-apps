## Why

Severyn's feedback (Dec 9 2026, phone): V1's board tiles are easier to scan than V2's; a tap on a unit should not start a team; the board's list controls belong at the top, with a count of the units left hidden.

## What Changes

- Board tiles in V1 style: square-edged on the rank colour, smaller portrait (keeping V2's rarity badge), bigger rank icon, the name after the rank icon. Columns at least 8rem wide.
- Pressing a unit selects its column's objective (as the heading does); a "Team for N objectives" button at the top creates a team on the selection.
- The Units control moves above the table as Collapse / Best 7 / Expand; an 8th row shows "+N" hidden units per column.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: Event board, unit chip, unit list collapse.

## Impact

apps/web Event board and EventUnitChip, en/de/es/fr `legendaryEvents` locales.
