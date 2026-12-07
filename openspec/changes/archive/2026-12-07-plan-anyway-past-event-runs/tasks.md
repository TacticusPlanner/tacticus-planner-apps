## 1. Search

- [x] 1.1 `recommendUpgrades` takes `anyway`: no too-late drop, steps evaluated as done for every run, `firstRun` null when a step is ready after every plan run starts.
- [x] 1.2 `chosenAsDone` and `allReady` helpers for Plan anyway's ceiling and ready summary.

## 2. Draft and Upgrades step

- [x] 2.1 `usePlanDraft` runs a second, target-bound search while Plan anyway is on (`offersPlanAnyway`, `planAnywayTarget`), lists and ticks its recommendations, and keeps the exploring search for the verdicts; target and horizon changes turn it off.
- [x] 2.2 The Upgrades step shows the offer, the active notice with its way back, the "Ready after run N starts" group, the Plan anyway verdict and the all-ready line; copy in every locale.
- [x] 2.3 Tests: Plan anyway search (past the last run, past the horizon, target stop), `allReady`, `upgradeGroups`, `upgradesVerdict`, `offersPlanAnyway` / `planAnywayTarget`, and the wizard turning Plan anyway on and off.
