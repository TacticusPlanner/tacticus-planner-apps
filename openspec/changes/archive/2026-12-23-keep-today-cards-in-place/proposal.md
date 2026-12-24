## Why

On phones the cards under Today's plan jump while the player looks at them. PostHog `$web_vitals` for `/dailies/raids` on Mobile, Dec 8-15, 2026: 470 CLS samples, p75 0.29 (poor is over 0.25), and the largest shift is most often the stack below the plan. It happens minutes after load: a sync lands, raided nodes leave the plan (or Bonus raids takes its place at the energy limit), the plan card changes height, and Bonus raids, Shops, Onslaught and Today's attempts move. Reproduced at 390px with a real roster: 0.62 when a sync reached the energy limit, 0.19 when the plan got longer, 0.21 when it got shorter.

## What Changes

- **The cards below the plan stay where they are on screen** when the plan changes while the player can see them. A shorter plan keeps the freed height at the end of its card; a longer one shows as much as fits, with "Show all N" for the rest.
- The plan takes its own height again once that moves nothing the player sees, on "Show all N", and when the project, options, filters, grouping, sort, daily energy or page width change.
- **A new day starts the page over**, so an app left open overnight shows the new plan in full.
- Nothing changes with four tracks, where the cards sit beside the plan.

## Capabilities

### New Capabilities

### Modified Capabilities

- `daily-raids-today`: the dashboard's cards stay in place when a sync changes the plan.

## Impact

- `apps/web/src/fsd/pages/dailies`: `ui/today/today-dashboard.tsx`, `ui/today/use-plan-area-hold.ts`, `model/today/plan-area-hold.ts`, `ui/today-page.tsx`.
- Locales en/de/es/fr. No API change.
