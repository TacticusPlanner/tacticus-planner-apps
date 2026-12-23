## Why

PostHog's free tier caps the project at 1M events a month, and events past the cap are dropped until the period resets. In the 30 days to Dec 14 2026 V2 sent 871k events; a normal day is now about 30k (0.90M a month) and a Legendary Event week adds about 110k, so the next period would likely cross 1M. Three streams answer their questions just as well from a sample: `$web_vitals` (17% of events), the routine `auth_step` successes (59% of `auth_step`, 10% of events) and `legendary_event_next_token_shown` (85% plain `token` state). `$pageleave` fires only on tab close and duplicates `$prev_pageview_duration`. Audit and decisions: the "PostHog event volume audit (Dec 2026)" doc.

## What Changes

- `$web_vitals` is sent for 25% of users, `legendary_event_next_token_shown` for 20%, and the routine `auth_step` steps (cached restore succeeded, hidden frame succeeded or skipped, quiet renewal skipped) for 5%. Failures, renewals and redirects are always sent.
- Sampling is per user (a hash of the analytics id, drawn per stream), in the SDK's `before_send`, and every sampled event carries `sample_rate` so counts can be scaled back up.
- `$pageleave` is no longer captured.
- Expected effect: about 0.53M events in a normal month (0.62M with an LE week), with `mobile_nav_tapped` and `legendary_event_tab_viewed` left in full for now.
- **Extended Dec 23.** The period from Dec 15 had 369k events after eight days, about 35k a day, so it would reach the cap around Jan 10. `mobile_nav_tapped` (7.5k a day) is now sent for 10% of users and `legendary_event_tab_viewed` (3.3k a day) for 25%, which saves about 9k events a day.

## Capabilities

### Modified Capabilities

- `product-analytics`: high-volume streams are sampled per user; no page-leave event.

## Impact

- `apps/web/src/fsd/shared/analytics` (`event-sampling.ts`, `analytics-provider.tsx` init options).
- PostHog insights on `$web_vitals`, `auth_step` routine steps or `legendary_event_next_token_shown` counts must divide by `sample_rate`; rates and percentiles need no change. Insights that used `$pageleave` use `$prev_pageview_duration` instead.
- No API, locale or UI change. The CSP report `sample_rate` is a separate change, after the enforced policy's post-deploy check (`enforce-csp` task 2.1).
