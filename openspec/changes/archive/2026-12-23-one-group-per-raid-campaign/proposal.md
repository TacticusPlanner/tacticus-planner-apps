## Why

With Group by: Campaign, a campaign could show several times on Dailies > Raids, each time with one battle ([Daily Raids Campaign Grouping Broken](https://tacticusplanner.userjot.com/feedback/p/daily-raids-campaign-grouping-broken), issue #1192). Battles only merged while neighbouring upgrades shared a campaign, so one upgrade farmed elsewhere split the groups after it. The control's help promises "One header per campaign", so the player stays in one campaign.

## What Changes

- Today's plan and Bonus Raids show each campaign once within a goal (or once in the Combine goals list), with all of its battles under it. Campaigns go in the order of their most urgent upgrade, battles in urgency order.
- Home's raids card groups the same way.
- With Sort: Rarity, a campaign can still show again further down, so a lower-rarity battle never moves above a higher-rarity one.
- Unchanged: what is raided and the energy spent, Group by: Upgrade, and the HSE and HRE lists, whose order is a ranking.

A less urgent battle can now sit above a more urgent one from another campaign. Group by: Upgrade keeps strict urgency order.

## Capabilities

### New Capabilities

### Modified Capabilities

- `daily-raids-today`: one group per campaign.

## Impact

- `apps/web/src/fsd/features/daily-raids/model/campaign-groups.ts`, used by `RaidSchedule` and Home's raids widget. No API or copy change.
