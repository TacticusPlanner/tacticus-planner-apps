## Why

Ticking more What if battles than the run still has tokens for crashed the Legendary Event page ("Missing token -1's marker") whenever a later run was still to come. PostHog shows it 41 times for 9 players on v2.11.1 during Lysander run 2 (Dec 13–19, 2026). The ticks can take more tokens than the bucket holds, which left the current run with a negative supply.

## What Changes

- Tokens a what-if takes beyond the bucket are paid by the run's later tokens: free ones first, then ad tokens, then planned bonus delivery.
- The run in progress never supplies fewer than 0 tokens, and later runs keep their own tokens.

## Capabilities

### Modified Capabilities

- `legendary-event-synced-progress`: what the ticks do when they take more tokens than the run has.

## Impact

- `apps/web/src/fsd/features/legendary-event-tokens/lib/token-supply.ts`. No API, locale or layout change.
