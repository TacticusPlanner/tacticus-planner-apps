## 1. Plan tab mission ticking

- [x] 1.1 `TokenPlanList` takes a per-run `missionsInput`, shown at the end of each run's Missions order summary.
- [x] 1.2 `RunMissionsQuickInput` starts with the not-synced line and takes `defaultOpen`; copy in every locale.
- [x] 1.3 The event page's Plan tab passes the run's quick mission inputs (lists closed) to the Token plan.
- [x] 1.4 Tests: summary shows the run's inputs only when given; the not-synced line; lists closed with `defaultOpen` off.
