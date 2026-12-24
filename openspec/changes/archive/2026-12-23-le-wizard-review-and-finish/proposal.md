## Why

Create puts the new goals after every other goal, while the wizard's dates assume they are farmed first. On a test account the wizard said Jan 16 and the Goals page Mar 23, for a run that starts on Jan 17.

## What Changes

- In Review, choose "First, before my other goals" or "After my other goals", each with its real ready date. First lists the other Legendary Event plans it moves, old and new date, and warns when one misses its run.
- A finish screen with Open today's raids and Open the plan.
- Four steps: Runs moves into Review, and Upgrades can create with the suggested teams.
- The event's currency icon and each number once; the footer stays at the bottom on desktop.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` and `ui/plan-wizard/`.
- Locales en/de/es/fr. No API change.
