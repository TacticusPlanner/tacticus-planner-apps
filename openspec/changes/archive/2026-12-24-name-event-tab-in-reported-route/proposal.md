## Why

The Legendary Event page is the only route whose INP needs improvement (desktop P75 260 ms, web vitals review of Dec 24, 2026), and nobody can tell which of its six tabs is slow: every tab is reported as `/legendary-events/:eventId/:tab`. The question this answers: which event tab responds slowly or shifts, and which tabs do players actually use? The slow tab is the one to optimise first.

## What Changes

- A route can declare that a parameter only takes values from a fixed list. The reported route then names the value: `/legendary-events/:eventId/run`, `/legendary-events/:eventId/plan`. Ids, and values outside the list, stay placeholders.
- The Legendary Event page declares its tabs. It is the only route with such a parameter today.
- The new label reaches everything built on the reported route: `web_vitals_<metric>_route`, `$pathname`, `$current_url`, `$prev_pageview_pathname`, and `route_pattern` on `$pageview`, `rage_tap` and `api_error_shown`.
- Switching tabs is now a route change, so it sends a `$pageview`. Before, only opening the page did.

The bare event path (`/legendary-events/:eventId`), which opens the default tab (Current run while the event is live, else Overview), stays a route of its own.

Volume: from the 14 days to Dec 24, about 24,000 more `$pageview` events in two weeks with a run in them (some 2,500 a day during the run, under 1,000 a day otherwise), 3-4% of all events. PR #1231's sampling of `mobile_nav_tapped` saves more than that.

## Capabilities

### Modified Capabilities

- `product-analytics`: a route parameter with a fixed list of values is reported by value.

## Impact

- `apps/web/src/fsd/shared/analytics/route-handle.ts`, `apps/web/src/fsd/app/providers/posthog-provider.tsx`, `apps/web/src/fsd/pages/legendary-events/route.tsx`.
- PostHog: history before the release stays under `/legendary-events/:eventId/:tab`. No saved insight filters on that path.
