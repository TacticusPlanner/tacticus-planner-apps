## 1. Enforce the policy

- [x] 1.1 Move the full policy into `Content-Security-Policy` with `frame-ancestors 'none'`, remove `Content-Security-Policy-Report-Only`, keep `report-uri`, `report-to` and `Reporting-Endpoints`
- [x] 1.2 Add UserJot's R2 host to `connect-src`
- [x] 1.3 Give `/redirect.html` the same policy with `frame-ancestors 'self'`
- [x] 1.4 Serve the production build with these headers and check in a browser that the entry page, Library pages and the redirect page load with no CSP violation

## 2. After deploy

- [ ] 2.1 Check PostHog `$csp_violation` events with `$csp_disposition = enforce` for blocked first-party requests during the first days after the production deploy
- [ ] 2.2 On archive, update the spec Purpose: the policy is enforced, not report-only
