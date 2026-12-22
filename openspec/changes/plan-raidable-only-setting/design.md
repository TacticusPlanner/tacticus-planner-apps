## Context

See `proposal.md` for motivation. `useEligibleCampaignBattles` is the only place that knows both the reached battles and which of them are manual (`manualBattleIds`), and all four planners read it:

| Caller                            | Feeds                                                   | Manual battles today                             |
| --------------------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| `use-daily-raids`                 | Today, Schedule, Home, quests, HRE                      | marked; dropped when the chip's option is passed |
| `use-home-screen-event-locations` | HSE lists                                               | dropped when the chip's option is passed         |
| `use-goal-catalog`                | Goals, previews, Insights, unlock paths, Library offers | ignored                                          |
| `use-upgrade-farming-days`        | LE plan wizard, quest prep                              | ignored                                          |

The chip is stored per browser under `dailies.quickFilters`. Account on/off choices are flags in `preferences`, read through `usePlanningSettings`.

Two main-spec statements are already out of date and are left alone here: "Today quick filters" says HSE and HRE ignore Fewer raids and Combine goals, while the code applies them. This change only separates "Raidable only" from that text.

## Goals / Non-Goals

**Goals:** one place applies the setting, so a new planner follows it without extra work; every surface shows the same dates.

**Non-Goals:** predicting when a manual battle becomes raidable; finding medal counts the API doesn't send; changing Fewer raids, Combine goals or CE nodes only.

## Decisions

### The shared hook applies the setting

`useEligibleCampaignBattles` reads the setting and returns a new `farmableBattles`: the reached battles, without manual ones when the setting is on, each manual one flagged `manual: true` when it is off. All four callers build their planning battle map from it. `selectFarmNodes` already orders by `manual`, so the tie fix needs no engine change.

`availableBattles` (every reached battle) and `manualBattleIds` stay, for material details, location markers, HRE's by-hand list and attempts. Passing an option from each page was considered; that is how Goals and the wizard were missed.

The entity reads the setting through `@/entities/planning-setting/@x/player-data-override`. `planning-setting` doesn't import `player-data-override`, so there is no cycle.

### The hook's `ready` includes the setting

`ready` stays false while settings load, so goals never show a date and then move it. A failed read counts as ready with the default, off. `use-upgrade-farming-days` doesn't read `ready` today; it already waits for settings through `usePlanningSettings`, so it needs no new wait.

### One hook owns the switch and the chip

`entities/planning-setting` exports `usePlanRaidableOnly()`: `{ on, setOn }`, where `on` is the pending value while a save runs and the stored value otherwise. Pending values stay local to the control; plans follow the stored value, so a failed save never recalculates them. Writes to `/settings` send a revision, so `setOn` uses the serial write queue in `usePlanningSettingsEditor`, extracted so both share it.

`useTodayQuickFilters` keeps its shape: `raidableOnly` joins its result from the account setting, as "CE nodes only" joins from the Raids Filters, and is never written to browser storage. A stored `raidableOnly` is ignored when read. It is not copied to the account, because that would move goal dates without the player asking, and two browsers could disagree.

`raidableOnly` leaves `TodayQuickFilterOptions` and the `useDailyRaids` options. `hasManualRaids` goes too, as it only decided whether to show the chip.

### Blocked goals

Dropping a material's last node gives the existing `NoFarmLocation` blocker, with no new reason. `farmUnlockPaths` already lists nodes missing from the planning map, so the excluded battle appears by itself, but as "1 battle to go", which is wrong for a beaten battle with 1 or 2 medals. A new path kind, `medals`, takes manual battle ids, sorts first and reads "needs 3 medals".

### The wizard note

The farming-days estimator already collects `missingOnslaughtAlliances` while it runs, and the Upgrades step shows a notice from it. `manualOnlyUnits` follows the same path: when a chain is blocked, every `NoFarmLocation` blocker is checked against the excluded manual ids, and the unit is added when at least one blocker has a dropping manual battle and none is without one. It is a set of unit ids, so each unit counts once.

The note uses the same `HowToRead` disclosure as the Onslaught notice, with a button that opens the existing `PlanningSettingsDialog`. Desktop and mobile share this form.

### Desktop and mobile

There is no separate mobile structure. The chip row wraps, and the dialog is already a `ResponsiveDialog`. Tour targets stay the same.

## Risks / Trade-offs

- [Goals lose their date when the setting is on] → intended; the blocked row names the battle to clear, and the switch's hint says so.
- [Beaten battles with 1 or 2 medals still count as raidable unless recorded] → the spec states the assumption; players record them on the battle as today.
- [`useGoalCatalog` mounts once per goal row, so each row now also reads settings] → the entity hook reads only the flag from the shared query cache and creates no mutation.
- [Changing the setting recalculates goals, Insights and the wizard search] → the same cost as changing daily energy.
- [An API without the flag rejects the save] → the API change deploys first.

## Migration Plan

Deploy after the companion `plan-raidable-only-setting` change in `tacticus-planner-api`. Rolling the web app back brings back the per-browser chip; the stored account flag is then unused and harmless.

If time runs short before 17 January 2027, task group 5 (the wizard note) can move to its own change, together with its spec delta. Everything else stands without it.
