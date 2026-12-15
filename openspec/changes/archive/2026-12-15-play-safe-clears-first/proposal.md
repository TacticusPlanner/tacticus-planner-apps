## Why

The token plan picks the most points token by token (V1's rule), so a strong team is chained down its lane to the edge of its depth before cheaper, safer battles. Severyn wants the run to play its safe clears first and keep the riskier battles (past a team's safe depth) for the end, where a failed token or a missed token refill costs the least. A run spends the same tokens in any order, so the run's points don't change.

## What Changes

- Each run's tokens are re-sorted after planning: safe clears first, Likely clears next, Maybe clear tokens last, plan order within a tier, never ahead of the battle that opens them. Points per token and per run stay the same; running points, forecast markers, Up next and the Token plan follow the new order.
- The Next token card gets a "Safe clears first" reason when the re-sort changes which token it shows.
- Up next rows past the safe depth carry a "Likely clear" tag and never fold with safe battles.
- The planner itself (`planTokens`, V1 parity) and the 1-click plan are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: Safe-first order of each run; Next token reason; Up next Likely clear tag; Token plan list worked-example scenarios.

## Impact

- `apps/web/src/fsd/features/legendary-event-tokens/lib/safe-first-order.ts` (new), `token-plan-view.ts`, `token-plan.ts` (reason type), `token-groups.ts`, `ui/up-next-table.tsx`, `ui/next-token-card.tsx`, locales (en/de/es/fr).
