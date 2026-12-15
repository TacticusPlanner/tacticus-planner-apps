## Why

REQ-304 / apps#1115: a player had Gamma Min 3 Hits and No Bolter cleared on battles 1-15 and Rapid Assault cleared on 1-9. For battle 10 the token plan sent their Rapid Assault + Min 3 Hits + No Bolter team instead of their stronger Rapid Assault-only team. With the extra objectives already cleared, both teams' tokens are worth the same there, and on equal value the plan kept the earlier team in lane order (V1 `computeNextBestTokenInTrack`), whichever was added first.

## What Changes

- Choice per lane: on equal value on the same battle, the plan prefers the stronger team: the one whose depth for the run reaches further past the battle, then the one covering fewer objectives, then the earlier team as before. A multi-objective team still wins every battle where its extra objectives score.
- Deliberate deviation from V1; the plan's total points don't change, only which team plays tied battles.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-token-plan`: stronger team wins a tie on one battle.

## Impact

- `features/legendary-event-tokens/lib/token-plan.ts` (`bestInLane`, `isStrongerPick`, `teamDepth`). Everything built on the token plan (Next token card, Up next, Missions order, Close the gap) follows.
- No API, stored-data or copy change.
