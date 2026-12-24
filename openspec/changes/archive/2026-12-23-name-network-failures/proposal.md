## Why

A request that gets no response is reported as `api_error_shown` with `api_route` `unknown` and status 0: 138 players in 8 days (Dec 2026). The event can't answer which calls fail for players, or whether they were offline, timed out or were cut off, so there is nothing to act on.

## What Changes

- The API client turns a rejected fetch into the same `ApiError` as any other failure: status 0, the request's route template, and a cause (`offline`, `timeout` or `network`). A request the app cancelled keeps its `AbortError`.
- `api_error_shown` carries the real `api_route` for those failures and a new `network_cause` property (null when a response came back). A `TypeError` from outside the API client still reports as `unknown` with a null cause, which now separates it from a failed API call.
- On screen such a failure still shows the feature's own translated message, never the browser's "Failed to fetch", and is still retried where a network failure was. The Legendary Event plan wizard, which did show the browser text, now shows the translated one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `api-error-handling`: a request with no response is one more `ApiError`, with a cause, shown with the feature's own text.
- `product-analytics`: `api_error_shown` names the route and the cause of a request with no response.

## Impact

- `shared/api/api-client.ts` (`networkCause`, `apiErrorText`), `shared/api/api-error-watch.ts`, `shared/analytics`.
- The features that showed `error.message` for any `ApiError` use `apiErrorText(error, fallback)` instead.
- Volume: the once-a-minute limit is per route, so one dropped connection can now report a few routes instead of one `unknown`. About 200 events in 8 days before; still far below the sampling threshold.
