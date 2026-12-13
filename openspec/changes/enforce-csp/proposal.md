## Why

The full Content Security Policy has been report-only since Nov 26, 2026, sending violations to PostHog as `$csp_violation`. A review of all reports on Dec 13, 2026 (about 90,000 in 30 days) shows the policy is ready to enforce:

- The large first-party groups are fixed: Zod's `eval` probe and the missing `collect.jotlens.com` and `frame-src 'self'` sources (`fix-csp-violations`). The UserJot SDK's own `eval` stopped on Dec 7, 2026, and the current `uj.js` contains none.
- Since Dec 8, 2026 there are about 270 reports a day from about 100 browsers. About three quarters come from browser extensions (`sandbox eval code`, `moz-extension`, `safari-web-extension`), antivirus that rewrites the header, or injected adware. Enforcing does not affect any of them, or it blocks what should be blocked.
- One first-party gap is left: the UserJot SDK fetches images from its Cloudflare R2 bucket (`userjot-cdn.b1ecb60d227288db8ce8ea5b121ea3c1.r2.cloudflarestorage.com`) under `connect-src`.
- The few browsers that still hit Zod's probe are harmless: Zod catches the error and parses with its interpreter.

## What Changes

- The full policy moves from `Content-Security-Policy-Report-Only` into `Content-Security-Policy` and gains `frame-ancestors 'none'`, which was the only directive enforced before. The report-only header is removed.
- `connect-src` gains UserJot's R2 host, the exact host only, not `*.r2.cloudflarestorage.com`.
- The policy keeps `report-uri` and `report-to posthog`, so blocked requests still show up in PostHog.
- `/redirect.html` gets the same enforced policy with `frame-ancestors 'self'` instead of the bare `frame-ancestors 'self'` header. A route header replaces the global header with the same name, so without this the redirect page would have no policy at all.

## Capabilities

### Modified Capabilities

- `web-security-headers`: the Content Security Policy is enforced, allows UserJot's R2 host, and still reports to PostHog; the redirect page carries the same policy.

## Impact

- `apps/web/public/staticwebapp.config.json` only. No code, API or locale change.
- A resource the policy does not list is now blocked instead of reported. Rollback is reverting this file.
