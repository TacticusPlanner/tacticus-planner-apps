## 1. Friction events

- [x] 1.1 Add `rage_tap` (detector, control naming without page text, opt-out for steppers) and verify unit tests for control lookup, naming, test id cleaning, burst counting and the document listener.
- [x] 1.2 Add `api_error_shown` (`ApiError.route`, the query and mutation cache watcher with a one-minute repeat window) and verify unit tests for what is and isn't reported.
- [x] 1.3 Declare both events, map them to snake_case in the provider, wire them in `posthog-provider.tsx` while identified, and verify the provider mapping test.
