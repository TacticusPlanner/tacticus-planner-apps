## Why

Players want to see the upgrades they raid in order of rarity, so the Mythic and Legendary ones stand out and can be raided first. Today's plan and Bonus Raids always list upgrades by time to finish (UserJot: [Add Rarity Sorting for Raid Items](https://tacticusplanner.userjot.com/feedback/p/add-rarity-sorting-for-raid-items), issue #762).

## What Changes

- Dailies › Raids gets **Sort: Time to finish | Rarity** in the page toolbar's View slot, after Group by, remembered per browser (`tp.dailies.raidSort`).
- **Rarity** orders the resources inside each goal (or the one Combine goals list) shards first, then upgrades Mythic to Common, ties keeping the time-to-finish order. With Campaign grouping, rows follow the same order: a campaign group never pulls a lower-rarity row above a higher-rarity one.
- Display only: goal priority, energy and what gets raided stay as planned. Combine goals plus Rarity lists every goal's upgrades in one list by rarity.
- Each change reports `daily_raids_sort_changed` with the picked sort.

## Capabilities

### Modified Capabilities

- `daily-raids-today`: Today's plan and Bonus Raids can be sorted by rarity.

## Impact

- `apps/web`: `features/daily-raids` (sort model, switch, `RaidSchedule`, `groupScheduleByCampaign` bands), Today's toolbar, a new `dailies` preference field, the analytics event, and `dailies.raidSort` copy in every locale. No API change.
