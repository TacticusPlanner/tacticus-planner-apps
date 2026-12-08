## Why

The Campaign Events planner was the most picked feature in the December 2026 V2 survey (75 of 198 players), and several players still open V1 just for its Plan › Campaign Events page (UserJot: [Campaign Events planner (like V1)](https://tacticusplanner.userjot.com/feedback/p/campaign-events-planner-like-v1), issue #29). V2's Insights card "Best events to farm" ranks whole events, but it doesn't split an event into its Standard and Extremis tracks, doesn't say which node to farm each material at, and is one card among several.

## What Changes

- New page **Plan › Campaign Events** (`/plan/campaign-events`), V1 parity (phase 1 of #29):
  - Toolbar: the shared project select (Find) and Locations: Reached | All (View), the same control as Insights.
  - Tabs **Extremis** (default) and **Standard**, each with a count of ranked events.
  - Each tab ranks every campaign event, running or not, by the share of the plan's needed items the track drops, then by energy per item. A row shows the share and the total energy; opening it lists every needed material with its count, the track's cheapest node for it ("Battle 4", "Battle 2B" for a Challenge node), the raids and energy that take, and the goals it is for.
  - Empty states: no active goals (Create goal), and no reached battle of the track dropping a need (Show all battles, Update event progress).
- Insights' "Best events to farm" links to the new page; My Game › Campaign Events gets a "Plan campaign events" link.
- The plan run adds `eventTracks` to its farming insights (reached and all locations), built from the same contributions as the Insights cards.

Out of scope (later phases of #29): reserving an upcoming event's drops (REQ-209 / #748), progress chests and event points (need catalog data), target-stage goals.

## Capabilities

### New Capabilities

- `campaign-events-planner`: the Plan › Campaign Events page.

## Impact

- `apps/web`: `features/goal-planning` (event track model, `cheapestFarmingNodes` / `farmingSpotOf` / `compareFarmingSpots` extracted from the farming-spot summary), `entities/campaign-insight` exports `eventTier`, a new page under `pages/goals`, the Plan nav item, the Insights and My Game links, a page tour, and copy in every locale. No API change.
