## Why

`api_error_shown` with `api_route` `unknown` and status 0 comes from a `TypeError` that didn't go through the API client. 21 players hit it in the first day of v2.12.0, 7 of them on `/dailies/raids`. The event can't answer what failed (another fetch, a response cut off mid-read, or a bug in a query), so there is nothing to act on.

## What Changes

- `api_error_shown` carries a new `error_message` property for those failures: the first 80 characters of the error's message, with URLs and ids replaced. It is null for the API client's own failures, which already name their route and cause.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `product-analytics`: `api_error_shown` says what the browser reported for a failure that isn't the API client's.

## Impact

- `shared/api/api-error-watch.ts`, `shared/analytics`, and `shared/analytics/replace-ids.ts` (moved out of the rage tap code so both use it).
- Volume: no new events. The once-a-minute limit still counts kind, route and status only, so of two different `unknown` failures within a minute only the first is reported.
