## Why

Issue #918 (UserJot REQ-252): the Now run's free-token count includes a regeneration tick that lands exactly on the run's end, so Run status can promise one token more than the player can use (Discord example: next token in 0.5 h, run ends in 6.5 h, shown 3, really 2). A full Planned run already drops that last tick (7 × 8 − 1), so the two paths disagreed.

## What Changes

- The Now run counts only regeneration ticks that land before the run's end. A tick at the run's end, or within its last minute (absorbs the whole-second rounding of the synced timer), is not counted.
- The null-bucket path follows the same rule (ticks every 3 h from now), dropping V1's tick at the run's end.

## Capabilities

### Modified Capabilities

- `legendary-event-run-forecast`: Token supply per run, Now free tokens.

## Impact

`apps/web`: `features/legendary-event-tokens/lib/token-supply.ts` and its test. Run status, the token plan and the run forecast read the corrected supply. No API, copy or i18n change.
