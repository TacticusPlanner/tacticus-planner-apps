## 1. Sampling

- [x] 1.1 Add `event-sampling.ts`: per-stream rates, the routine `auth_step` rule, a stable per-user hash, and a `before_send` step that drops sampled-out events and tags the rest with `sample_rate`
- [x] 1.2 Run it before `sanitizeCapture` in the SDK's `before_send`
- [x] 1.3 Unit tests: rates per event and step, stable and per-stream buckets, about the right share kept, failures never dropped

- [x] 1.4 Sample `mobile_nav_tapped` at 10% and `legendary_event_tab_viewed` at 25%, with tests

## 2. Page leave

- [x] 2.1 Set `capture_pageleave: false` and update the provider test

## 3. After deploy

- [ ] 3.1 A week after release, check that a normal day sends about 25k events and that sampled events carry `sample_rate`
