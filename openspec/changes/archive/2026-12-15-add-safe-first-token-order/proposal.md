## Why

The token plan picks the most points token by token (V1's rule), so a strong team is chained down its lane to the edge of its depth before cheaper, safer battles. Severyn wants a way to play the run's safe clears first and keep the riskier battles (past a team's safe depth) for the end, where a failed token or a missed token refill costs the least. A run spends the same tokens in any order, so its points don't change. Severyn chose a separate order next to Points and Missions rather than changing the default.

## What Changes

- New **Safe first** order on the Order switch (Points, Safe first, Missions) of the Next token card and the Token plan, remembered per device: each run's tokens re-sorted into safe clears, likely clears, then Maybe clear tokens, plan order within a tier, never ahead of the battle that opens them.
- In Safe first, the Next token card says "Safe clears first" when that changes the token it shows.
- Up next rows past the safe depth carry a "Likely clear" tag in every order and never fold with safe battles.
- The Points order, the planner (`planTokens`, V1 parity), the Missions order and the 1-click plan are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: Safe first order; its Next token and Up next; the Order switch gains Safe first.

## Impact

- `apps/web/src/fsd/features/legendary-event-tokens`: `lib/safe-first-order.ts` (new), `lib/token-plan-view.ts`, `lib/token-plan.ts`, `lib/token-groups.ts`, `model/token-plan-order.ts`, `ui/mission-order-view.tsx`, `ui/next-token-card.tsx`, `ui/token-plan-list.tsx`, `ui/up-next-table.tsx`; `shared/lib/browser/storage-keys.ts` (new `safeFirstOrder` preference); locales (en/de/es/fr).
