## Why

Players cannot refuse a unit or plan one of their own, and the Teams step does not say which members count as upgraded or why a lane has no team. Opening the wizard right after Create suggests more teams.

## What Changes

- "Not this unit" searches again without it; "Add an upgrade" shows the gain of a chosen one (REQ-294, REQ-284).
- Mark upgraded members with their planned rank.
- Say what a lane without a team is missing.
- Do not suggest more teams right after Create.
- Team units side by side on desktop.
- Research only: points per day of ability levels against ranks.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`
- `legendary-event-plan-generation`

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` and `ui/plan-wizard/`.
- Locales en/de/es/fr. No API change.
