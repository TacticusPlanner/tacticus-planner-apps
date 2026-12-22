## Why

While a run is live, the plan wizard opens on that run. Upgrades only count for a run they are ready before, so every step reads "Too ambitious" with 0 goals and "No step is within reach" (Severyn, Lysander run 2). For the next run, months away, the upgrade list stops at 12 even when more upgrades would be ready in time and the target is still short.

## What Changes

- **The next run is the default.** The Target step opens on the first run that has not started. A live run stays in the picker, marked "Live now", and is the default only when it is the last run.
- **The time before the run ends the list, not 12 upgrades.** The search goes on past 12 upgrades while a step on offer is out of reach and upgrades still fit before the horizon run starts, up to 40. Once every step is within reach it ends at 12, as before.
- **Plan anyway** uses the same 40-upgrade cap, so it never lists less than the upgrades ready in time.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-generation`: when the upgrade recommendations end.
- `legendary-event-plan-wizard`: the default run, the live run's label, and the cap in the stop note and Plan anyway.

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` (`plan-upgrades.ts`, `plan-inputs.ts`, `plan-ceiling.ts`, `use-plan-draft.ts`) and `ui/plan-wizard/target-step.tsx`.
- Locales en/de/es/fr: one new string. No API change.
- A search that goes past 12 upgrades takes longer (about half a second per extra upgrade on a desktop CPU); it runs in slices, and in idle time once the chosen target is settled.
