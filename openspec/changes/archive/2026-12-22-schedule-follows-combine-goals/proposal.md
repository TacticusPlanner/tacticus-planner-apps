## Why

With Combine goals on, a player saw Hypermaterial Shifter at 0/8 on Plan > Schedule and 8/32 on Dailies > Raids 16 seconds later (Dec 20, 2026), and Raids raided it today while Schedule started it tomorrow. Both pages agree that 24 are left, but Combine goals changed only Raids: Schedule kept goal-priority order and counted one goal's current milestone. The Raids details also said "Needed by Ahriman" for a total that counted a second goal. Of the options considered, the maintainer chose that Schedule follows Combine goals.

## What Changes

- **Schedule follows Combine goals.** While the chip is on, every Schedule day comes from the pooled plan, so its Today raids what Raids does, and its counts cover every goal, starting from the Raids figure. A line under the toolbar says so and links to Raids.
- **"Needed by" names every goal in the figure**, on Raids, Home and Insights, and on Schedule while the chip is on.
- **Today's plan header** says "all goals as one list" while the chip is on; it still said "goal priority order".
- **Shard totals add up over goals on one unit.** Goals that split a unit's stars each lack only their own steps, but the total took the largest one, so it could read as reached while the plan still farmed. It is now the shards held plus what every goal lacks, which is the last goal's absolute target.
- Goals dates, Insights, Home and the HSE and HRE lists still ignore the chip. Fewer raids and the other options still change only Raids.

## Capabilities

### New Capabilities

### Modified Capabilities

- `daily-raids-plan`: Schedule follows Combine goals.
- `daily-raids-today`: what the chips change; whom the material details name.

## Impact

- `apps/web/src/fsd/features/daily-raids`: `daily-raids-calc.ts`, `daily-raids-progress.ts`, `plan-day-cells.ts`, `material-details.ts`, `daily-raids.domain.ts`, `ui/material-details.tsx`.
- `apps/web/src/fsd/pages/goals/ui/schedule/schedule-page.tsx`.
- Locales en/de/es/fr. No API change.
