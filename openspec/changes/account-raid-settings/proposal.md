## Why

V1 kept its raid settings on the account, and every plan followed them. In V2 the same choices are chips on Dailies > Raids, remembered per browser, so goal dates, Schedule and Insights ignore them, and a farm order chosen on a phone is unknown on a desktop. V1's custom location matrix has no V2 match at all (TacticusPlanner/tacticus-planner-apps#1079), and Goals and the Legendary Event plan wizard plan battles the player can't raid yet, so their dates can't be met (TacticusPlanner/tacticus-planner-apps#924).

## What Changes

- Planning Settings gets the account's raid settings: raid order (By priority or Combined), Fewer raids, Raidable only, and Raid locations, a table of campaign types per upgrade rarity and for shards.
- Every raid plan and date follows them: Today, Schedule, the Home raids widget, HSE, HRE, quest prep, goal dates and previews, Insights, and the Legendary Event plan wizard.
- The "Plan options" chips offer the opposite of the account's setting (By priority when the account combines goals) and last for the visit. They no longer save anything, and chips remembered in a browser are dropped.
- Schedule follows all three chips, not only Combine goals.
- A goal whose every location is ruled out is blocked with that reason. A location pinned on a goal still counts.
- "Unlocks at" lists reached battles that still need 3 medals while Raidable only is on, and the wizard says when the settings left upgrades out.
- With Raidable only off, goal estimates and the wizard prefer a raidable battle over a manual one at equal energy per item, as Today already does.
- Import from V1 brings the raid order, Fewer raids and the location matrix along with daily energy.
- Two analytics events say which settings and chips players use.

## Capabilities

### New Capabilities

- `plan-raid-settings`: what each account raid setting does, which planners follow it, its default and its loading and failure states.

### Modified Capabilities

- `planning-settings-access`, `daily-raids-today`, `daily-raids-plan`, `goal-blocker-reasons`, `legendary-event-plan-wizard`, `v1-profile-import`, `product-analytics`.

## Impact

- `entities/planning-setting`, `entities/goal-farming`, `entities/player-data-override`, `features/{daily-raids,goal-planning,upgrade-farming,v1-import}`, `pages/{dailies,goals,legendary-events}`.
- New copy in en, de, es and fr.
- Companion change: `account-raid-settings` in `tacticus-planner-api` stores the settings. It deploys first.
