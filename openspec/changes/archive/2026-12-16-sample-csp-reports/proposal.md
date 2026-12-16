## Why

PostHog's free plan caps the project at 1M events a month, and the Dec 14, 2026 event-volume review decided to sample CSP reports at 10% once the policy was enforced and checked. That check passed on Dec 16, 2026 (`enforce-csp`): the enforced policy blocks nothing first-party, and its ~250–300 reports a day are almost all browser-extension noise.

## What Changes

- The PostHog report URL in `report-uri` and in `Reporting-Endpoints` gains `&sample_rate=0.1`, on every document and on `/redirect.html`. PostHog then keeps about one report in ten. It samples by the report's document URL and the minute, so a page that breaks for many visitors still shows up.
- CSP reports go from ~270 to ~27 events a day.

## Capabilities

### Modified Capabilities

- `web-security-headers`: CSP violation reports are sampled at 10% by PostHog.

## Impact

- `apps/web/public/staticwebapp.config.json` only. No code, API or locale change.
- Counts of `$csp_violation` are a sample from now on. Compare them with each other, not with traffic.
