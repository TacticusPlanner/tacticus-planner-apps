## Why

Plan › Campaign Events (phase 1 of [Campaign Events planner (like V1)](https://tacticusplanner.userjot.com/feedback/p/campaign-events-planner-like-v1), issue #29) copied V1. Planning an event well needs more than V1 showed: which materials only events drop, what a whole event costs when both tracks are farmed, whether an event is running and when the next one starts, and which battles the player hasn't reached yet without switching the whole page between Reached and All.

## What Changes

- **Event-only materials**: a material no regular campaign node drops is badged "Only in events" and listed first; a row's summary counts its event-only items, and tracks with more of them rank first.
- **Whole event** tab (open by default) before Extremis and Standard: both tracks at once, each need at the cheaper of their nodes, each material naming its track ("Extremis · Battle 2B").
- **Schedule line** under the toolbar: the running event and when it ends, and when the next campaign event starts, from the events calendar (an unconfirmed date reads "about"). The running event (from synced live progress) gets a "Running now" badge on its rows.
- **Locked battles inline**: the Reached/All Locations control is removed. Every battle counts; a material whose node the player hasn't reached is badged "Not reached", a row counts its not-reached items, and a hint links to My Game › Campaign Events to update event progress.

## Capabilities

### Modified Capabilities

- `campaign-events-planner`: whole-event tab, event-only materials, schedule line and running badge, locked battles in place of Locations.

## Impact

- `apps/web`: `features/goal-planning` insights (`buildEventTracks` gains event-only, reached, track per material and the whole-event row; `buildFarmingInsights` takes every and reached node), `pages/goals` Campaign Events page, list and a new schedule model and hook, and copy in every locale. No API change.
