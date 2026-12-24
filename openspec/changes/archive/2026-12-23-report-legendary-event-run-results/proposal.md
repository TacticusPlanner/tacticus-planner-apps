## Why

After Lysander run 2 (Dec 13–19, 2026) the analytics could say which battles were cleared, but not whether players got what they planned: no event carries a run's points, its target or the tokens left unspent. The question this answers: do plans predict the points a run really brings, and do players run out of plan before they run out of tokens? If plans land well short or past the result, the estimates need tuning; if many tokens are left, the planner has to offer better uses for them.

## What Changes

- The web app sends one `legendary_event_run_completed` per run and browser, the first time the event page opens after the run ended: the points reached, the project's target, the points the token plan forecast when the page first showed it during the run, the tokens held at the last sync the page saw during the run and how long before the end that was, and the number of teams.
- The forecast, the bucket and the sync time are remembered in the browser during the run, because the game stops reporting them when the run ends.

About 900 players log battles in a run and two thirds of them open the event page again within days, so this is some 600 events a run. It needs no sampling.

## Capabilities

### Modified Capabilities

- `product-analytics`: a run's summary is a declared event.

## Impact

- `apps/web/src/fsd/shared/analytics`, `apps/web/src/fsd/pages/legendary-events/model/legendary-event`, one new `tp.user.` storage key (cleared at sign-out like the rest).
- No API, locale or layout change. The privacy page already covers usage events and local copies of planner data.
