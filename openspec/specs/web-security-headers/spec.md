# web-security-headers Specification

## Purpose

Defines the baseline security response headers the static host sends with the app's documents, so content sniffing, referrer leakage and unused browser features are constrained without breaking sign-in, analytics, feedback or catalog loading. A full Content Security Policy is first sent report-only, so violations show up in the browser console on staging before an enforcing policy replaces it at launch hardening.

## Requirements

### Requirement: Documents carry baseline security headers

Every document response from the static host SHALL include `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`.

#### Scenario: Entry document response

- **WHEN** a browser requests `/` or any path the hosting fallback rewrites to the entry document
- **THEN** the response carries all three headers with the stated values

### Requirement: The app cannot be framed by another site

Every document response SHALL include `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`, except the MSAL redirect page (`/redirect.html`), which the app loads in a hidden same-origin frame for silent sign-in and which SHALL instead carry `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`.

#### Scenario: Another site embeds the app

- **WHEN** a page on another origin loads the app in a frame
- **THEN** the browser refuses to render it

#### Scenario: Silent sign-in still completes

- **WHEN** the app restores a session through a hidden identity-provider frame that returns to `/redirect.html`
- **THEN** the redirect page renders in that frame and hands the response back to the app

### Requirement: A report-only Content Security Policy lists every origin the app uses

Every document response SHALL include a `Content-Security-Policy-Report-Only` header that allows scripts only from the app's own origin and the UserJot CDN, and network connections and frames only to the app's own origin, the API, the sign-in authority, PostHog and UserJot. The entry document SHALL contain no inline script, so the policy needs no hash or nonce. The policy SHALL report each violation to PostHog's CSP report endpoint for the app's PostHog project, through both `report-uri` and `report-to` (with a matching `Reporting-Endpoints` header), so violations seen by real visitors can be reviewed before the policy is enforced.

#### Scenario: Normal use reports no violation

- **WHEN** a user signs in, syncs, browses the app and opens the feedback board on staging
- **THEN** the browser console shows no Content Security Policy report

#### Scenario: Theme still applies before first paint

- **WHEN** the entry document loads with a stored dark theme
- **THEN** the dark theme is applied before the app renders, from a same-origin script file

#### Scenario: A violation reaches PostHog

- **WHEN** a visitor's browser loads a resource the report-only policy does not allow
- **THEN** the resource still loads, and the browser sends a violation report to PostHog, where it is recorded as a `$csp_violation` event with the blocked URL, the violated directive and the document URL

### Requirement: Cache directives are unchanged by this policy

Adding security headers SHALL NOT change any `Cache-Control` directive already defined for the entry document, assets or the redirect page.

#### Scenario: Entry document still revalidates

- **WHEN** the entry document is requested after the headers are added
- **THEN** its `Cache-Control` still requires revalidation, as required by `app-error-recovery`

### Requirement: The app evaluates no strings as code

The app's own scripts SHALL NOT call `eval` or `new Function`, so the Content Security Policy allows scripts without `'unsafe-eval'`. Zod's JIT, which probes and compiles with `new Function`, SHALL be turned off through `globalThis.__zod_globalConfig` by a same-origin classic script that the entry document loads before the bundle.

#### Scenario: Parsing data reports no eval violation

- **WHEN** the app builds and parses Zod schemas on any page
- **THEN** the browser reports no `script-src` violation for `eval` from the app's own assets

#### Scenario: The policy is enforced

- **WHEN** the policy is sent as `Content-Security-Policy` instead of report-only
- **THEN** the app loads and parses its data as it does under the report-only policy
