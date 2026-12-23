## 1. Name network failures

- [x] 1.1 Rethrow a rejected fetch as an `ApiError` with status 0, the route template and a cause, leave cancelled requests alone, and verify unit tests for each cause and the cancellation.
- [x] 1.2 Report the route and `network_cause` on `api_error_shown` and verify the watcher and provider mapping tests.
- [x] 1.3 Show the feature's own text for a failure with no response (`apiErrorText`) and verify its unit test and the affected features' tests.
