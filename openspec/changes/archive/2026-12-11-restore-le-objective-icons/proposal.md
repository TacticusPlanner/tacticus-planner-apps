## Why

Testers reported that the Legendary Events units table (Teams tab, cross-lane Eligibility leaderboard) no longer shows which restrictions a unit fits: each Alpha / Beta / Gamma cell now shows only a count such as "2 / 5", and the objectives sit behind a hint. Severyn asked to bring the row of restriction icons back (Dec 11 2026).

## What Changes

- Each lane cell of the cross-lane leaderboard shows the lane's objective icons again, met ones at full strength and the others muted, each with a tooltip and accessible text, above the points figure (as before audit row T6 in #1026).
- The "n / m" count and its hint go away. The "Remaining points" grouped head, the Rarity column and the rank label next to the rank icon stay as they are.

## Impact

- `apps/web`: `pages/legendary-events/ui/legendary-event/overview/cross-lane-leaderboard.tsx` and its test; two now-unused locale strings removed in en/de/fr/es.
- Specs: `legendary-event-eligibility` (cross-lane leaderboard lane cells).
