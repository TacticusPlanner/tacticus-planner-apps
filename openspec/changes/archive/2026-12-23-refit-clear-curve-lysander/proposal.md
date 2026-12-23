## Why

Lysander run 2 (Dec 13–19, 2026) logged about 9,900 battles with the team, its power and whether it cleared. They disagree with the clear curve in two ways:

- **Tight battles clear more than the curve says.** Teams with 1.36 to 1.8 times the power a battle asks for cleared about four in five; the curve called 1.36 a coin flip. Fabius Bile's battles agree (71% in the same band).
- **Beta's Psyker teams clear much less.** Teams covering Beta's Psyker objective cleared 53% of the battles they had one to three times the power for, against 83% for every other team. The same psykers in mixed teams did as well as anyone.

## What Changes

- The clear curve's likely ratio goes from 1.36 to 1.1 and its stretch ratio from 0.79 to 0.64; the exponent and the sure ratio stay. Most teams read the same depth or one battle deeper, and their safe depth doesn't move.
- A lane's objective can carry a power factor for the teams that cover it. Lysander Beta's Psyker objective gets 0.55. Every team estimate on the lane reads it: team cards, the token plan, suggestions, roster potential, upgrade impact, the master table and the plan wizard.
- The curve version in analytics becomes `2026-12-23-lysander-refit`, so results logged under each curve stay apart. The logged power ratio still compares the team's own power, without the factor.

## Capabilities

### Modified Capabilities

- `legendary-event-clear-estimates`: the clear curve and its bands, and objective factors.

## Impact

- `apps/web`: `entities/legendary-event/lib/clear-estimate.ts` and `objective-factors.ts`, and the lane config in the event page, the master table and the plan wizard. No API, locale or layout change.
- The fit is recorded in `tacticus-planner-docs` (`research/lre/clear-depth-calibration.md`).
