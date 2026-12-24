## Context

`useEligibleCampaignBattles` is the only place that knows both the reached battles and which of them are manual, and all four planners read it (`use-daily-raids`, `use-home-screen-event-locations`, `use-goal-catalog`, `use-upgrade-farming-days`). The engine (`entities/goal-farming`) already supported Fewer raids and Combine goals, passed only by Raids.

## Goals / Non-Goals

**Goals:** a new planner follows the settings without extra work, and every surface shows the same dates.

**Non-Goals:** a raid order per project (a later change), predicting when a manual battle becomes raidable, V1's All locations strategy.

## Decisions

### Raidable only is applied in the shared battles hook

`useEligibleCampaignBattles` returns `farmableBattles`: the reached battles, without manual ones while the setting is on, each manual one flagged `manual` while it is off. `selectFarmNodes` already orders by `manual`. `availableBattles` and `manualBattleIds` stay for material details, location markers and HRE's by-hand list. Its `ready` waits for the settings, so goals never show a date and then move it.

### Raid locations mark the catalog

`withLocationRules` marks a material's ruled out farm locations as `excluded` once, where the catalog is read. `collectFarmNodes` skips them unless the goal pins locations. A filter argument through every estimate call was considered; one missed call would give another date, and the marked data also reaches the displays that explain a plan. When nothing is left out the catalog objects are returned unchanged.

### Order and Fewer raids are arguments

They change how the engine spends energy, not which nodes exist, so each planner passes the stored values to `estimatePlan`.

### Chips are kept in memory

`visit-raid-options` holds only the flags a chip turned to the opposite, so a later change of the account's setting still applies to the others. It is module state: it survives navigation and ends with the page, which is what "for this visit" says. Saving the chip to the account was built first and dropped (Severyn, Dec 24): a quick look at another plan moved every goal date.

### The wizard

The search estimates chains one after the other, so the raid order doesn't apply to it. Ticked upgrades get their dates from the Goals plan, which follows the order. The estimator collects `leftOutUnitIds` when every blocked material of a chain drops at a reached battle the settings leave out.

## Risks / Trade-offs

- Players who used a chip on one browser lose it once. The settings start at the defaults, so nobody's goal dates move without a choice.
- Goals lose their date when Raidable only or Raid locations leaves no battle. The blocked row names the reason.
- Combined ignores goal priority everywhere, including Insights. The hint in Planning Settings says so.

## Migration Plan

Deploys after the API change. Rolling the web app back leaves the stored settings unused and harmless.
