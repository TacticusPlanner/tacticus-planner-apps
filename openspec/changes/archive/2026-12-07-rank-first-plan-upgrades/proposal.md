## Why

The plan wizard's upgrade search builds each recommendation from one to three next steps, where a step is one rank or one star. Ranks are the main power source: a rank multiplies stats by about 1.25 up to Diamond 3, a star adds 10%. Mixing them has two costs:

- A rank above the unit's rarity cap needs the ascension first. When that takes three or more star steps (Epic 1 red star to Legendary), the rank no longer fits in one recommendation, and an ascension that adds no points alone is never picked, so the rank is never reached.
- About two thirds of the chains the search scores are star-only or star-heavy chains that rarely win, and each chain costs a full team regeneration and token forecast. On Severyn's Lysander roster, round 1 scored 340 chains for 47 units; every pick was a rank-up.

Severyn (2026-12-07): plan by rank, and let the ascension a rank needs be added from it.

## What Changes

- A candidate is a rank-up of one to three ranks from the unit's state (after its earlier recommendations). When the target rank is above what the rarity allows, one Ascension to the lowest progression that allows it comes first; a locked unit starts with Unlock (Unlock alone stays a candidate). Star promotions are never a candidate on their own.
- A unit's recommendations add at most six ranks (was: six steps).
- The Upgrades step shows a recommendation as the rank reached ("Rank to Diamond III"), then "Ascends to <progression> first" / "Unlocks first" when they apply, and "<N> farming days · ready about <date>".

## Capabilities

### Modified Capabilities

- `legendary-event-plan-generation`: candidates are rank-ups with the ascension they need.
- `legendary-event-plan-wizard`: Upgrades step rows read as the rank reached with what comes first, and their farming days.

## Impact

- `apps/web`: `entities/legendary-event` (`rankUpSteps`), `pages/legendary-events` plan wizard (`plan-upgrades.ts`, `upgrades-step.model.ts`, `upgrades-step.tsx`), `features/legendary-event-goals` (exports `GoalLabels`) and `legendaryEvents` copy. No API change.
- About 2.5x fewer chains per round (138 vs 340 on the Lysander roster above): the search took 4.4 s instead of 8 s there, with the same three recommendations.
