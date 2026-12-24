## Why

A player reported that the Onslaught daily disappeared (REQ-360, apps#1172). Today dropped its whole plan, and the Onslaught card and tile with it, whenever today had no raid left: for goals that only Onslaught supplies, and on any day the player had raided out every node their goals farm. Plan > Schedule showed its empty state in the same cases, against its own "Onslaught-only goal" scenario.

## What Changes

- **A plan exists while any day has work.** Onslaught runs, shop purchases and raids that start on a later day count, not only raids open today.
- **Today's plan card says "No raids left for today."** when the plan raids on some day but shows none today. It still said that no goal has farmable campaign needs, which is only true when no day has a raid.

## Capabilities

### New Capabilities

### Modified Capabilities

- `daily-raids-today`: the Onslaught card without raids; the plan card's empty message.
- `daily-raids-plan`: when Schedule has a plan to show.

## Impact

- `apps/web/src/fsd/features/daily-raids`: `daily-raids-calc.ts`, `ui/raid-state.tsx`.
- `apps/web/src/fsd/pages/dailies`: `today-view-model.ts`, `today-plan-card.tsx`.
- Locales en/de/es/fr. No API change.
