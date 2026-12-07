## 1. Search

- [x] 1.1 `recommendUpgrades` returns `stop` (target, cap, no ceiling, or exhausted with too-late / unestimated / no-gain unit counts) and takes the horizon, dropping steps ready after the horizon run starts as too late.
- [x] 1.2 `useRecommendations` passes the horizon and keeps `stop` on the done state.

## 2. Upgrades step

- [x] 2.1 `shortfallReasons` turns the stop into the reasons to show when the upgraded ceiling is below the target.
- [x] 2.2 The Upgrades step shows them under the verdict (role status), keeping "No upgrade adds points before this run ends." for an empty list with no reason; copy in every locale.
- [x] 2.3 Tests: search stop reasons (late, unestimated, cap, target, horizon), `shortfallReasons`, and the wizard showing a reason for an out-of-reach target.
