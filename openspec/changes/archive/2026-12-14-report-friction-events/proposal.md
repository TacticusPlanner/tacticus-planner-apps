## Why

Autocapture and replay are off by design, so PostHog cannot show which controls players tap again and again with no result, and failed API calls that a page shows as an error never reach analytics (only uncaught exceptions do). The "PostHog events: best-practice audit for UX" doc (Dec 14 2026) chose two declared friction events (rows 3 and 5, Decision "Do it").

## What Changes

- `rage_tap`: 3 or more taps within 1 s on the same control. Properties: `control` (nearest test id, ids replaced with `{id}`), `control_kind` (`data-slot`, role or tag), `is_disabled`, `x_band` / `y_band` (tenths of the viewport), `route_pattern`, `route_group`. No page text. Text entry, sliders and steppers (marked `data-rapid-taps`) are skipped, and so is plain text, so a triple click that selects a paragraph never reports.
- `api_error_shown`: a query that fails with no data to show, or a failed mutation. Properties: `api_route` (route template without `/api/v1`, `unknown` when no response came back), `status` (0 when no response), `issue_code`, `kind` (`query` / `mutation`), `route_pattern`, `route_group`. 401s are left to the sign-in steps. The same kind, route and status is reported at most once a minute.
- `ApiError` keeps the route template it was thrown for (`route`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `product-analytics`: the two friction events; "Only declared events are captured" allows declared events built from taps; client errors stay the only exception event.

## Impact

- `shared/analytics/rage-tap.ts`, `shared/api/api-error-watch.ts`, `ApiError.route`, `posthog-provider.tsx` (wiring while identified and loaded), `query-provider.tsx` (watch the query and mutation caches).
- `NumberStepper` and the goal card's ability stepper carry `data-rapid-taps`.
- Volume: about 3k to 8k events a month together.
