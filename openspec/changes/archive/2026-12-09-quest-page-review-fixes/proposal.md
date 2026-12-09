## Why

Review of apps#1037 (Quest page audit fixes) and Severyn's phone feedback: the faction lists should use the shared allowed-factions chip in one row, the phone battle list should not collapse tiers, and the battle rows should follow the style guide (icon sizes, "+N" types, row names, selected colour).

## What Changes

- Header: allowed and enemy factions as two `AllowedFactionsChip`s in one row (the chip gains `heading`, `short` and `shortOnPhone`).
- Battle list: every tier open on phones too; rows use `visibleEnemies` (moved to `shared/lib`), `portrait-sm`/`portrait-xs` enemy portraits, an sr-only "Battle N" name and `bg-primary/10` when selected.
- Battle sheet: "N of 17" and default-size pager buttons. Cap line uses `ProgressionSummary`. Featured pin is a `HintTrigger`.

## Impact

- Specs: quest-event-tracker.
- Code: apps/web quest-event feature, dailies quest page, shared `AllowedFactionsChip`, shared `visibleEnemies`.
