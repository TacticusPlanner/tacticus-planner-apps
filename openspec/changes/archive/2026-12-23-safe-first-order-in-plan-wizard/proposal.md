## Why

The plan wizard's Token plan (Review step) lists Safe first on its Order switch, but the order was never built there: the 1-click plan was left out when Safe first was added. A click on it changed nothing and left Points selected, so the button read as broken (Severyn, Dec 23, on Farsight). Missions already works there.

## What Changes

- The wizard's token plan has a Safe first order: each run's safe clears first, then likely clears, for the same tokens and points. A token's risk is read from its team's estimate on the run it is spent in, whose roster has the upgrades ready by then.
- A depth set in the wizard, or a kept team's stored depth, counts as safe, as a manual depth does on the event page.
- The Order switch only lists orders that exist, so no option can do nothing.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: Safe-first order also covers the 1-click plan.

## Impact

- `apps/web/src/fsd/features/legendary-event-tokens`: `lib/token-plan-view.ts`, `lib/safe-first-order.ts` (supply slots stay in order), `ui/mission-order-view.tsx`, `ui/token-plan-list.tsx`, `ui/next-token-card.tsx`.
- `apps/web/src/fsd/pages/legendary-events/model/plan-wizard`: `plan-teams.ts` (safe depth per run), `plan-ceiling.ts`, `use-plan-draft.ts`. The upgrade search doesn't build the order.
