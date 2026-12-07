## Why

The Tacticus API doesn't report Legendary Event mission progress, so missions are ticked by hand. On the Plan tab the Token plan's "Missions this run" summary shows "0/10 done" with no way to tick them there and nothing saying they aren't synced (UserJot: [Tick off LE missions from the Plan tab](https://tacticusplanner.userjot.com/feedback/p/tick-off-le-missions-from-the-plan-tab), issue #677).

## What Changes

- On the event page's Plan tab, each run section's "Missions this run" summary (Token plan in Missions order) ends with that run's quick mission inputs: Regular missions (and Premium with Show paid options on), each with Done and Plan to complete, lists closed. Ticking saves like the run inputs drawer.
- The quick mission inputs (Plan tab and the Next token card) start with "Missions aren't synced from the game. Tick them here as you finish them."
- The plan wizard's Token plan is unchanged.

## Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: Missions order run summaries on the Plan tab can tick missions; the quick mission inputs say missions aren't synced.

## Impact

- `apps/web`: `features/legendary-event-tokens` (`TokenPlanList` `missionsInput`, `RunMissionsSummary` `input`), `features/legendary-event-plan` (`RunMissionsQuickInput` note and `defaultOpen`), the event page's Plan tab, and `runInputs.missionsNotSynced` copy in every locale. No API change.
