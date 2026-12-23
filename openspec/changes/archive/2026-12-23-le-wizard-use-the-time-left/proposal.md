## Why

The default target is often reachable already, so the plan ends with no goals although weeks are left before the run. A target 201 points short reads "Too ambitious" like one 5,000 short, and a target with 1 point to spare looks safe.

## What Changes

- Suggest upgrades that fit before the run even when the target is reached: "Use the 25 days left".
- Show each target's price: "4 upgrades · about 18 days".
- Label near misses "Close", with the ways to finish.
- Label thin margins "Tight".
- Star and rarity icons on the target cards.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`
- `legendary-event-plan-generation`

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` and `ui/plan-wizard/`.
- Locales en/de/es/fr. No API change.
