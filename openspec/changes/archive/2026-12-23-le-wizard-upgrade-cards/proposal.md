## Why

An upgrade card says how many points it adds, but not which objectives it helps or what it costs. Each upgrade is timed on its own with the full stock, so two upgrades that need the same material both count it.

## What Changes

- Time the selected upgrades together, in order, on one stock and one day's energy.
- Keep each card's gain fixed whatever is selected; the total sits in the summary.
- Show the objectives each upgrade helps as icons, by lane, and its biggest gain (REQ-342).
- Show the rank now and after as icons, with the energy and the scarcest material.
- One line of help with the rest behind "How to read this", unit portraits with their rarity, a segmented control for Just enough / All / None, and the whole card selectable.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`
- `legendary-event-plan-generation`

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` and `ui/plan-wizard/`.
- Locales en/de/es/fr. No API change.
