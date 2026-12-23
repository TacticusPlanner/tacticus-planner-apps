## Why

`api_error_shown` reports a failed validation as `issue_code` `validation` and nothing more, so PostHog shows that a save was refused but not which field the API refused. The question it should answer is which inputs the planner lets users send that the API rejects; each one is a form to fix.

## What Changes

- `api_error_shown` gains `invalid_fields`: the sorted field paths the API's problem names (for example `["goals[0].config.rank.start"]`), empty when it names none. Field paths only, never values or messages.
- The one-minute repeat window still keys on kind, route and status, so a second failure on a different field within the minute is not reported.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `product-analytics`: `api_error_shown` names the invalid fields.

## Impact

- `shared/api/api-error-watch.ts`, `shared/analytics/analytics-event.ts`, `shared/analytics/analytics-provider.tsx`.
- No change in event volume.
