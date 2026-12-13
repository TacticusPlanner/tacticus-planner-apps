## Why

On Plan › Schedule each day card has a fixed height and scrolls its own material grid. When the summary, the "Some goals cannot finish yet" panel and the unit filter push the strip down, the page scrolls anyway, so players scroll twice: the page to reach the strip, then every long day on its own (UserJot: [Expand Schedule Days to Show Full Contents](https://tacticusplanner.userjot.com/feedback/p/expand-schedule-days-to-show-full-contents), issue #1060).

## What Changes

- A day card grows to show its whole grid; the viewport-fill height becomes a minimum, so a short plan still fills the screen as before.
- No scroll inside a card: the page scrolls once. The strip still scrolls sideways.
- Each card keeps its own height, so one long day doesn't pad the others with empty space (on a phone, where one card shows at a time, that would mean scrolling past a mostly empty card).

## Capabilities

### Modified Capabilities

- `daily-raids-plan`: day cards grow to their contents instead of scrolling inside.

## Impact

- `apps/web`: `features/daily-raids/ui/plan` (`plan-day-card.tsx`, comment in `plan-day-strip.tsx`) and a Schedule page test. No API change, no new copy.
