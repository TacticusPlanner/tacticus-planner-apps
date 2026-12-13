## 1. Model

- [x] 1.1 `upgradeUsers`: every character whose rank-up slots use a material, directly or through crafted recipes, with per-slot amounts; `remainingUpgradeUse` for an owned character's progress. Unit tests.
- [x] 1.2 `usedByEntries`: a row per character (rank range, total), Still needed / All characters, owned flag, soonest need first. Unit tests.

## 2. UI

- [x] 2.1 `UpgradeUsedBySection` widget: count, Still needed / All characters toggle (only with a roster), character rows linking to the Library, "Show N more", loading, read failure and empty states.
- [x] 2.2 Inventory material details show it under "Needed by".
- [x] 2.3 Copy in en, de, fr, es. Component tests.
