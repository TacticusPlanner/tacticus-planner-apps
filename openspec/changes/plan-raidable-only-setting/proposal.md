## Why

"Raidable only" leaves out campaign battles the player can't raid yet, but it works only on the Dailies raid lists. Goal dates, Schedule, Insights and the Legendary Event plan wizard still plan those battles at their full daily attempts, so players who haven't cleared their campaigns get dates they can't meet (TacticusPlanner/tacticus-planner-apps#924). Farsight's third run starts on 17 January 2027, and players are planning upgrades for it now.

## What Changes

- "Raidable only" becomes one account setting that every planner reads: Today, Schedule, the Home raids widget, HSE, HRE, quest prep, goal dates and previews, Insights, and the Legendary Event plan wizard.
- Planning Settings gets a switch for it. The "Raidable only" chip on Today, HSE and HRE turns the same setting on and off.
- The chip is always offered where the raid lists' chips show. Before, Today hid it unless today's plan had a manual battle.
- The setting is off by default. A chip choice saved in a browser before this change is not carried over.
- With the setting off, goal estimates and the wizard prefer a raidable battle over a manual one at equal energy per item, as Today already does.
- A goal left with no raidable location is blocked, and its "Unlocks at" list says which battle needs 3 medals.
- The wizard's Upgrades step says when upgrades were left out because of the setting.

## Capabilities

### New Capabilities

- `plan-raidable-only`: what the setting does, which planners follow it, its default and its loading and failure states.

### Modified Capabilities

- `planning-settings-access`: the Planning Settings dialog offers the setting.
- `daily-raids-today`: the chip is the account setting, no longer a Today-only choice.
- `goal-blocker-reasons`: "Unlocks at" lists reached battles that still need 3 medals.
- `legendary-event-plan-wizard`: the Upgrades step says when the setting left upgrades out.

## Impact

- Shared hook `useEligibleCampaignBattles` (`entities/player-data-override`) and its four callers: `use-daily-raids`, `use-home-screen-event-locations`, `use-goal-catalog` and `use-upgrade-farming-days`.
- `entities/planning-setting` (dialog and saving), the Today, HSE and HRE chips, the unlock paths and the wizard's Upgrades step.
- New copy in en, de, es and fr.
- Companion change: `plan-raidable-only-setting` in `tacticus-planner-api` adds the `PlanRaidableOnly` preference. It applies and deploys first.
