## ADDED Requirements

### Requirement: A request with no response is an API error with a cause

When a request gets no response, the client SHALL throw the same error type as for a non-2xx response, with status 0, the request's route template (never the URL) and a cause: `timeout` when the request's own time limit ran out, `offline` when the browser reports it is offline, otherwise `network`. A request the app cancelled SHALL keep its `AbortError` and SHALL NOT become an API error. A failure with status 0 SHALL count as transient wherever failures are retried, and SHALL be shown with the feature's own translated text, never the browser's.

#### Scenario: The connection drops while saving

- **WHEN** a goal save is rejected by fetch while the browser reports it is online
- **THEN** the error carries status 0, route `/api/v1/goals/{goalId}` and cause `network`, and the user sees the feature's translated failure text

#### Scenario: A page is left while it loads

- **WHEN** a query's request is cancelled because its page was left
- **THEN** the request rejects with its `AbortError`, not with an API error
