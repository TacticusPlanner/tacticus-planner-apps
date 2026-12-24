## Why

Before a Hero Release Event the page hid the mission chains, so a player couldn't see what they are or what they are
worth. A target tier showed the energy it would take "if you only raid" (1,430 a day for 60,000 points), which nobody
has, without saying what else scores or what is realistic. Get ready named 60 as the energy cap, which is only the cap at
Power Level 1.

## What Changes

- Points you can earn: an estimate of a day's points by source (raids, Arena, Guild Raids) at the refills picked, the
  energy saved for day 1, the total by the end and the tier it reaches. Upcoming events can take it as the plan.
- The target tier compares what it needs with that estimate, instead of naming an energy amount.
- Mission chains on an upcoming event: where the plan ends with and without them, and each chain's missions, currency and
  shards, with the pass chains the spend doesn't buy.
- Get ready uses the energy cap of the player's Power Level, and counts about 4 points per energy, not 3.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hre-payoff`: the points estimate, the chains before the start, the target's comparison and the player's energy cap.

## Impact

- `apps/web` Dailies > HRE (payoff layout), `entities/hre-mission`, locales en, de, fr, es.
- `global-values` reads the optional `maxStaminaByPowerLevel` (tacticus-planner-api#377). Until it is served, Get ready
  leaves the cap's number out.
