## RENAMED Requirements

- FROM: `### Requirement: A report-only Content Security Policy lists every origin the app uses`
- TO: `### Requirement: An enforced Content Security Policy lists every origin the app uses`

## MODIFIED Requirements

### Requirement: The app cannot be framed by another site

Every document response SHALL include `X-Frame-Options: DENY` and a `Content-Security-Policy` with `frame-ancestors 'none'`, except the MSAL redirect page (`/redirect.html`), which the app loads in a hidden same-origin frame for silent sign-in and which SHALL instead carry `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`. The redirect page's `Content-Security-Policy` SHALL otherwise be the same policy as every other document's.

#### Scenario: Another site embeds the app

- **WHEN** a page on another origin loads the app in a frame
- **THEN** the browser refuses to render it

#### Scenario: Silent sign-in still completes

- **WHEN** the app restores a session through a hidden identity-provider frame that returns to `/redirect.html`
- **THEN** the redirect page renders in that frame and hands the response back to the app

### Requirement: An enforced Content Security Policy lists every origin the app uses

Every document response SHALL include a `Content-Security-Policy` header that allows scripts only from the app's own origin and the UserJot CDN, and network connections and frames only to the app's own origin, the API, the sign-in authority, PostHog and UserJot (including UserJot's analytics endpoint and the exact host of its Cloudflare R2 image bucket). The response SHALL NOT include a `Content-Security-Policy-Report-Only` header. The entry document SHALL contain no inline script, so the policy needs no hash or nonce. The policy SHALL report each violation to PostHog's CSP report endpoint for the app's PostHog project, through both `report-uri` and `report-to` (with a matching `Reporting-Endpoints` header), so blocked requests seen by real visitors can be reviewed.

#### Scenario: Normal use reports no violation

- **WHEN** a user signs in, syncs, browses the app and opens the feedback board
- **THEN** nothing the app needs is blocked and the browser console shows no Content Security Policy violation

#### Scenario: Theme still applies before first paint

- **WHEN** the entry document loads with a stored dark theme
- **THEN** the dark theme is applied before the app renders, from a same-origin script file

#### Scenario: A violation reaches PostHog

- **WHEN** a visitor's browser loads a resource the policy does not allow
- **THEN** the browser blocks the resource and sends a violation report to PostHog, where it is recorded as a `$csp_violation` event with `$csp_disposition` `enforce`, the blocked URL, the violated directive and the document URL

#### Scenario: Feedback widget images load

- **WHEN** the UserJot widget fetches an image from its Cloudflare R2 bucket
- **THEN** the request is allowed
