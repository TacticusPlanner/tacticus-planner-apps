## Why

The Legendary Event page is the only route whose INP needs improvement (desktop P75 260 ms, web vitals review of Dec 24, 2026), and nobody can tell which of its six tabs is slow: every tab is reported as `/legendary-events/:eventId/:tab`. Pages that keep their tab in the query or in page state have the same gap, only less visible: every tab is reported as the page. The question this answers: which tab responds slowly or shifts, and which tabs do players actually use? The slow tab is the one to optimise first.

## What Changes

- A route can declare that a parameter only takes values from a fixed list. The reported route then names the value: `/legendary-events/:eventId/run`. Ids, and values outside the list, stay placeholders. The event page declares its tabs.
- A route can declare the query parameter its page keeps the tab in. The reported route then ends with the open tab: `/library/raid-bosses/:entityId/meta`. The default tab reports the route alone, as before. Declared by the Legendary Events tier list, the character, Machine of War, raid boss and Shops pages of Library, and Plan's Event shop and Campaign Events.
- Library › Shops and Plan › Campaign Events kept their tab in page state. It moves to the address (`?shop=`, `?track=`), so a link or a reload also keeps it.
- The new label reaches everything built on the reported route: `web_vitals_<metric>_route`, `$pathname`, `$current_url`, `$prev_pageview_pathname`, and `route_pattern` on `$pageview`, `rage_tap` and `api_error_shown`.
- Switching tabs on these pages is now a route change, so it sends a `$pageview`.

Left as they are: Survival, My Game › Items and Inventory, Guild Settings, Guild Raid and Guild War already have a static path per tab; tabs inside a card or a dialog are not pages; an incursion's `:tier` is a page of the same kind per tier, not a tab; the plan wizard's steps have their own event.

Volume, from page views and `legendary_event_tab_viewed` of Dec 13-23: about 600 more `$pageview` events on a normal day from the event page (some 2,500 during a run), and up to about 700 from the seven other pages together. Those have no tab event, so that assumes one switch per visit, the rate measured on Survival's tabs.

## Capabilities

### Modified Capabilities

- `product-analytics`: a tab is part of the reported route, from a path parameter or the query.
- `library-shops`: the selected shop is in the address.
- `campaign-events-planner`: the open track tab is in the address.

## Impact

- `apps/web/src/fsd/shared/analytics`, `apps/web/src/fsd/app/providers/posthog-provider.tsx`, the route configs of Legendary Events, Library, Plan and Dailies.
- PostHog: history before the release stays under the old routes. No saved insight filters on `/:tab`.
