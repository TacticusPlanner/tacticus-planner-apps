## Why

Once a player has played every token the plan gives their teams, the Next token card says "Your teams have nothing left to clear" while the run still has tokens and the lanes still have points. The plan only books battles up to each team's headline (likely) depth, but the estimate is a 50% point, and PostHog shows planned tokens on battles the estimate reads as below likely still cleared about 70% of the time (528 of 754 in the 60 days to Dec 18, 2026). Spare tokens have no other use in the plan, so trying battles past the estimate is free upside. Severyn (Lysander run 2, 19 spare tokens, 3,910 points left in Gamma, 200 shards short of the blue star) chose bonus attempts on the Next token card plus Close the gap past the estimate.

## What Changes

- **Bonus attempts on the Next token card.** When the teams have nothing left to clear but the run in progress still has tokens, the card shows the best battle past a team's depth (open in sync, earns points) instead of the empty state: the token view with "About N% to clear" and "Bonus try past the estimate · S spare tokens this run", a **Didn't clear** action instead of Maybe clear / Stop here, and up to two other tries under it. Attempts are ranked by points × rough chance, one per battle.
- **Rough clear chance.** A new entity helper reads a chance from the clear curve: 50% at the headline ratio, 90% at the sure ratio, 10% at the stretch ratio, logistic in the log ratio between and beyond. It is a ranking guide, shown to the nearest 5% and never 0% or 100%.
- **Didn't clear** remembers (per device, event and run) that the team missed the battle, so neither the card nor Close the gap offers it that battle or a later one again this run; a toast with Undo says so. It is logged as a `legendary_event_token_result` failure (no new event), and a shown bonus try that sync clears is logged as `legendary_event_token_cleared`, so the curve can be refitted past the estimate.
- **Close the gap past the estimate.** Close the gap also considers the first battle past a team's estimate (a team whose depth is at or past its estimate, with no mark on that battle) as a "Past the estimate" push (dice icon) with its chance. These pushes come after the existing kinds, ranked by gain × chance; the legend adds "Past the estimate".
- The planner (`planTokens`), the forecast and the 1-click plan are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: bonus attempts when the plan runs out.
- `legendary-event-run-forecast`: Close the gap lists battles past a team's estimate.

## Impact

- `apps/web/src/fsd/entities/legendary-event`: `clearChance` in `lib/clear-estimate.ts`.
- `apps/web/src/fsd/features/legendary-event-tokens`: `lib/bonus-attempts.ts` (new), `lib/token-plan.ts` (`tokensPastDepth`), `lib/token-plan-view.ts` (`bonus`, `bonusMisses`, estimator `chance`), `lib/milestone-push.ts` (`pastEstimate`), `ui/next-token-card.tsx`, `ui/milestone-gap.tsx`, `ui/token-mark-buttons.tsx`, `model/use-token-plan.ts`.
- `apps/web/src/fsd/pages/legendary-events`: `bonus-miss-memory.ts` (new, local storage `tp.user.legendaryEvents.bonusMisses`), the page's estimator `chance` and Didn't clear handler.
- Locales en/de/es/fr. No API change.
