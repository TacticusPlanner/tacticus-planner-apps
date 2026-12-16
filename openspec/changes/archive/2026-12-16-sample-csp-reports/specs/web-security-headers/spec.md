## MODIFIED Requirements

### Requirement: An enforced Content Security Policy lists every origin the app uses

Every document response SHALL include a `Content-Security-Policy` header that allows scripts only from the app's own origin and the UserJot CDN, and network connections and frames only to the app's own origin, the API, the sign-in authority, PostHog and UserJot (including UserJot's analytics endpoint and the exact host of its Cloudflare R2 image bucket). The response SHALL NOT include a `Content-Security-Policy-Report-Only` header. The entry document SHALL contain no inline script, so the policy needs no hash or nonce. The policy SHALL report violations to PostHog's CSP report endpoint for the app's PostHog project, through both `report-uri` and `report-to` (with a matching `Reporting-Endpoints` header), with `sample_rate=0.1` on the report URL, so blocked requests seen by real visitors can be reviewed while PostHog keeps only about one report in ten.

#### Scenario: Normal use reports no violation

- **WHEN** a user signs in, syncs, browses the app and opens the feedback board
- **THEN** nothing the app needs is blocked and the browser console shows no Content Security Policy violation

#### Scenario: Theme still applies before first paint

- **WHEN** the entry document loads with a stored dark theme
- **THEN** the dark theme is applied before the app renders, from a same-origin script file

#### Scenario: A violation reaches PostHog

- **WHEN** a visitor's browser loads a resource the policy does not allow
- **THEN** the browser blocks the resource and sends a violation report to PostHog, which keeps about one report in ten (sampled by document URL and minute) and records each kept report as a `$csp_violation` event with `$csp_disposition` `enforce`, the blocked URL, the violated directive and the document URL

#### Scenario: Feedback widget images load

- **WHEN** the UserJot widget fetches an image from its Cloudflare R2 bucket
- **THEN** the request is allowed
