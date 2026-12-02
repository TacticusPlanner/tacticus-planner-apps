## Why

On Plan > Insights "What's holding you back", the material icons under "Bottlenecks" and "Can't be farmed" did nothing, while the same icons on Dailies > Raids, Plan > Schedule, Home and the Insights materials card open where to get the material (REQ-249, apps#915).

On today's material details, nodes raided out today were dropped from "Also available from", so a material whose every node was used up looked unfarmable (REQ-250, apps#916).

## What Changes

- Bottleneck and "Can't be farmed" icons open the material details (popover on desktop, bottom sheet on a phone), loading the raid plan only when opened, with the materials card's plan line for upgrades.
- Today's details list nodes used up today after the raidable ones and before the locked ones, muted with "Used up today".

## Capabilities

### Modified Capabilities

- `daily-raids-plan`
- `goals-insights-materials`

## Impact

- `apps/web`: `features/daily-raids` (`planCellAlternatives`, material details, `PlannedMaterialDetails` icon size), `pages/goals` Insights holding-back card, `dailies.plan.cell.usedUp` copy in every locale. No API change.
