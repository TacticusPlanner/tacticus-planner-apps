## Why

Two players asked to see on the Goals page which goals finish in time for the next Legendary Event, so they can reorder their goals by it (REQ-353, REQ-363, apps#1177). Season fit offers Battle Pass, Guild Raid and Guild War only. A project can be related to a Legendary Event and shows this fit, but only for the goals put in that project.

## What Changes

- **Season fit gets a Next Legendary Event option**, on the unscoped Goals page and in project scopes. It measures goals against the earliest announced run, of any event, that starts after now, and names it: "Next LE · Farsight".
- While a run is live the option measures against the run after it, since the aim is to prepare. Estimated run dates are not used, because several events share one estimate.
- Goals show the project deadline's labels, accents and dividers ("Fits", "During event", "Misses by N d"), also in mobile reorder mode. There is no deadline header.
- With no later run announced, the option is disabled with "Not announced yet".

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-season-fit`: the new option and how its run is chosen and shown.
- `project-deadline-fit`: the unscoped page can show a Legendary Event fit, but never a project's.

## Impact

- `apps/web/src/fsd/entities/legendary-event`: `lib/next-run.ts`.
- `apps/web/src/fsd/features/goal-planning`: `model/deadline-fit/use-next-event-fit.ts`, `model/season-fit`.
- `apps/web/src/fsd/pages/goals`: the Season fit select, the Goals page and its fit view.
- Locales en/de/es/fr, including the tour text. No API change.
