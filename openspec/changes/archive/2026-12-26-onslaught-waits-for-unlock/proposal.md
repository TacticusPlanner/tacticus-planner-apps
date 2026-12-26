## Why

Dailies told a player to run Onslaught for a character they hadn't unlocked (REQ-370, apps#1248). Only an owned unit can be deployed in Onslaught, so those tokens were planned for runs that can't be played, and the next goal got none.

## What Changes

- **A locked unit gets no Onslaught runs until its Unlock goal is done.** Its Ascension goal's runs start the day after the unlock and never today; until then the tokens go to the next goal.
- **Without a way to date the unlock, Onslaught supplies nothing**: no Unlock goal in the plan, an Unlock goal that can't be finished, or a Machine of War (its unlock isn't costed).
- **A goal with campaigns off no longer takes the nodes from the unit's other goal.** An Onslaught-only Ascension goal made the same character's Unlock goal read as having no farming location.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-farming-estimates`: when Onslaught supplies a locked unit, and which nodes two goals of one unit farm.

## Impact

- `apps/web/src/fsd/entities/goal-farming`: `computeGoalAcquisition`, `estimatePlanSchedule`.
- `apps/web/src/fsd/features`: `daily-raids`, `goal-planning` (Insights, the creation preview), `upgrade-farming` (the Legendary Event plan wizard's dates).
- No new texts and no API change.
