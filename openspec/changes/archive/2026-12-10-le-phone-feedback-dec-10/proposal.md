## Why

Severyn's Dec 10 2026 feedback on the Legendary Event pages, tested on a phone: team cards' clear depth is hard to scan and edited from a hidden menu, the board's unit lists can collapse to nothing, the Teams toolbar is crowded, the create team dialog is busy, and the phone What if and Edit marks sheets have ragged rows, repeated hints and menus behind every cell. Mock-ups were agreed on the canvas (depth A, create team B, What if new, marks cycle); Severyn said "Start work on all that we agreed".

## What Changes

- Team cards: the depth pill starts after the battles already cleared for the team's objectives ("4–9") and opens a depth editor (content-height sheet on a phone, narrow dialog on desktop) with a breakdown; the bar greys the cleared battles; one summary line under it; "Edit clear depth" leaves the menu; the "Doesn't cover" line goes.
- Teams section: headed "Selected teams"; Suggest teams and Create team on one row, Sort on its own row; no "How points work" on the Teams tab.
- Event board: the best seven or all; no collapse to the headings.
- Create team B: unit rows following the LE unit tile view as checkboxes under "Meets …" / "Other units"; objective chips in one row; on a phone a team tray in the footer (portraits, reserve slot, Team n/5, depth pill opening the depth editor over the sheet); on desktop a team panel beside the list (Name, members, reserve, clear depth). No per-unit clears or points.
- Phone What if: one lane at a time with a lane switch, no card, one cell size, battle number ticks the battle, result pinned in the footer with Details.
- Phone Edit marks: a tap cycles a cell's mark (battle number: the whole battle), key and counts above Done; no menus.
- UI style guide: the one-value editor sheet and its overlay-on-overlay exception.

## Capabilities

### Modified Capabilities

- `legendary-event-teams`: team card depth, Teams section heading and toolbar, depth editor, team editor layout.
- `legendary-events-hub`: Event board unit lists (best seven or all), no "How points work" on the Teams tab.
- `legendary-event-synced-progress`: phone What if and Edit marks sheets.
- `legendary-event-team-editor-workflow`: picker rows, dividers, team tray / panel.

## Impact

apps/web Legendary Event Teams tab (team cards, depth editor, event board), the team editor (create and edit, also from the plan wizard and leaderboards), the run tab's phone sheets, EventUnitChip pick layout, en/de/es/fr `legendaryEvents` locales, the `ui-style-guide` skill. The `legendaryEvents.eventBoardCollapsedLanes` preference is no longer used. No API change.
