## Why

Severyn (Dec 14 2026) on the Next token card's Missions order: with "Use 20 abilities with Xenos" current, it suggested Beta · Psychic (2 Xenos) ahead of Beta · Physical (4 Xenos) on the same lane. The order kept each lane's tokens in points order, so a team that the points plan put second on a battle could never go first, and it never considered a different lineup. The Missions order should finish the current mission in the fewest battles while keeping clears reliable.

## What Changes

- Missions order: any team's token on a battle may go first once that battle is open (its previous battle won, in sync or by an earlier token), not only in the lane's points order. Each step weighs a token together with the tokens that must open its battle first, so the current mission finishes in the fewest tokens. Tokens are re-valued in the new order (the first token on a battle earns its defeat-all and scores), so each run's points stay the same.
- Missions order swaps (decision: "Safe clears, must stay safe"): on a battle the team clears for sure by the estimate, a token may be played with a swapped lineup when that moves the current mission further: owned units that count for the mission replace members that don't, each allowed on the lane and meeting every objective the team plays, and the estimate must still call the swapped lineup a Safe clear on that battle. No swaps on Likely clears, manual-only depths or battle-only missions (factions).
- The Next token card shows the swapped lineup (swapped-in tiles ringed) with "Swaps for this battle: A → B" and "Still a safe clear, with more progress on the current mission"; Up next rows and Token plan rows show "Swap A → B". The Missions order reason reads "Finishes the current mission in the fewest battles, for the same run points".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-token-plan`: Missions order (team order inside a lane, fewest tokens to the current mission, swaps), Next token card Points / Missions switch (reason text, swapped lineup).

## Impact

- `features/legendary-event-tokens/lib`: `mission-order.ts` (ordering, variants, re-valuing), `token-plan.ts` (`revalueTokens`, `PlannedToken.lineupSwaps`), new `lineup-swaps.ts` and `lineup-variants.ts`, `token-plan-view.ts` wiring, row grouping keeps tokens with different swaps apart.
- UI: `next-token-card.tsx`, `up-next-table.tsx`, `token-plan-rows.tsx`, new `lineup-swaps-line.tsx`; `legendaryEvents` strings in en/de/fr/es.
- The plan's teams are not changed; swaps are suggestions for one battle.
