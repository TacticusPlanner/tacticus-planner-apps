## 1. Setting

- [ ] 1.1 Confirm the companion API change is merged, run `pnpm --filter web api:pull <merge SHA>` and then `pnpm --filter web api:types`, and verify `UserPreference` in `schema.d.ts` includes `PlanRaidableOnly`
- [x] 1.2 Extract the serial settings write queue from `usePlanningSettingsEditor` and add `usePlanRaidableOnly` (pending value, stored value on failure); verify with unit tests for two quick changes, a failed save, and energy followed by the switch
- [x] 1.3 Add the switch and its hint to `PlanningSettingsDialog`, with real en, de, es and fr copy; verify with a component test that toggling saves at once and a failed save shows the dialog's error

## 2. Shared battle set

- [x] 2.1 Return `farmableBattles` from `useEligibleCampaignBattles` through a `planning-setting/@x/player-data-override` export, and include the setting in `ready`; verify with hook tests for on, off (flagged `manual`), settings loading and settings failed
- [x] 2.2 Build the planning map in `use-goal-catalog` and `use-upgrade-farming-days` from `farmableBattles`; verify with tests that Goals and the farming-days estimate skip a manual battle when on, and use the raidable battle first on a tie when off
- [x] 2.3 Move `use-daily-raids`, `plan-hook-mission-raids` and `use-home-screen-event-locations` to `farmableBattles`, and remove the `raidableOnly` option and `hasManualRaids`; verify that Schedule, the Home widget and quest pages follow the setting, and that material details and HRE's by-hand list still show manual battles
- [x] 2.4 Add an estimate test for the spec's worked example (Ancient Alloy, 20 needed) and verify day 4 with the setting off and day 8 with it on
- [x] 2.5 Test a goal that pins one raidable and one manual battle, and one that pins only a manual battle; verify the first farms the raidable one and the second is blocked

## 3. Chip

- [x] 3.1 Read and write "Raidable only" in `useTodayQuickFilters` through `usePlanRaidableOnly`, and ignore a stored browser value; verify that the other stored chips survive and that a failed save turns the chip back and shows an error toast
- [x] 3.2 Always offer the chip on Today, HSE and HRE; update `today-page.quick-filters.test.tsx` and the HSE and HRE page tests and verify they pass
- [x] 3.3 Rewrite the chip's help and note, and the Today tour's `quickFilters` step (it says Plan and Goals dates are not affected), in en, de, es and fr; verify the tutorial tests pass and no locale keeps English text

## 4. Blocked goals

- [x] 4.1 Add the `medals` path kind to `farmUnlockPaths` and "needs 3 medals" in en, de, es and fr; verify with unit tests for the next unbeaten battle, a 1-medal battle ahead of a locked node, and the setting off
- [x] 4.2 Verify with component tests that a goal's Blocked tooltip and Insights' "Can't be farmed" row both show it

## 5. Legendary Event wizard

- [x] 5.1 Collect `manualOnlyUnits` in `createFarmingDaysEstimator`; verify with tests for a manual-only material, a locked material, a unit with both, and one unit counted once
- [x] 5.2 Show the note with its Planning Settings button on the Upgrades step, with plural copy in en, de, es and fr; verify with a component test that turning the setting off reruns the search, removes the note and stays on the step

## 6. Shared verification

- [ ] 6.1 With the full local stack running and an account that has a goal whose material drops at a next unbeaten battle and elsewhere, a goal whose only reached location is manual, and an upcoming Legendary Event, verify that Today, Schedule, Goals, Insights and the wizard agree with the setting on and off
- [ ] 6.2 With an account that has no goals, verify that Today and Goals keep their empty states and the setting still saves

## 7. Desktop verification

- [ ] 7.1 At 768px or wider, check the chip row on Today, HSE and HRE, the switch in Planning Settings, the Blocked tooltip and the wizard note
- [x] 7.2 At 768px or wider, run the Today tour and check the plan options step's text

## 8. Mobile verification

- [ ] 8.1 Below 768px, in a same-origin iframe, check that the chip row wraps without cutting anything off, and check the switch, the blocked reason and the wizard note
- [x] 8.2 Below 768px, run the Today tour and check the plan options step's text

## 9. Gates

- [x] 9.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd`, `pnpm lint:knip` and `git diff --check`, and verify all pass
