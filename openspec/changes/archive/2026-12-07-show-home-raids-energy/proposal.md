## Why

Dailies > Today shows today's energy used against the daily energy in its glance, but Home's Daily raids card lists the plan with no energy at all, so players open Today just to see how much of the day's energy is spent (V2 survey). This ships ahead of the larger "Customize my Home screen" request (REQ-253, tacticus-planner-apps#844), which also asks for today's energy.

## What Changes

- Home's Daily raids card header shows today's energy used of the daily energy ("120 / 288" with the energy icon), the same numbers and format as Today's "Daily energy used" glance tile: the used energy alone when the daily energy is 0 (no limit), in the over-limit colour once the limit is reached.
- Both surfaces read one shared `todayEnergyUsage` from the daily-raids feature, so they can't drift.
- The total is hidden while the plan loads, fails, or there is no plan (no active goals, nothing farmable).

## Capabilities

### Modified Capabilities

- `home-raids-widget`: the header shows today's energy total.

## Impact

- `apps/web`: `features/daily-raids` (new `todayEnergyUsage`), Today's view model, Home's raids card, two `home.raids` strings in every locale. No API change.
