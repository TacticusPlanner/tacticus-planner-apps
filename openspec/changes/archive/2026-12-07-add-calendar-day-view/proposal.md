## Why

The Week and Month views draw each event as a Gantt bar, so a short or crowded bar shows only an icon or a cut-off name, and neither view says at what time an event starts or ends. Players asked for a Day view to see one day in full.

## What Changes

- A Day view joins Week and Month in the calendar's view switch (Day, Week, Month) and is remembered on the device like the others.
- The Day view lists every event running that day as its own row: game icon, full name, its start and end dates and times, and the Starts / Ends badge when the occurrence starts or ends that day. Two columns on desktop, one on phones.
- Previous / Next step by one day; Today returns to today; the range label reads the weekday and date.
- Faint day columns behind the Week and Month grids, with today's column tinted (shipped in the same PR).

## Capabilities

### Modified Capabilities

- `home-events-calendar`: the calendar offers a Day view next to Week and Month.

## Impact

- `apps/web/src/fsd/pages/home` (calendar range, view switch, new day list), `events.json` in all four locales.
