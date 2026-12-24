import type { PlanRaidSettings } from "@/entities/planning-setting"

/** The account raid settings' defaults: priority order, all tied locations, manual battles included. */
export const defaultPlanRaidSettings: PlanRaidSettings = {
  combineGoals: false,
  fewerRaids: false,
  raidableOnly: false,
}

/** For a test that replaces the whole planning-setting entity: the account rules nothing out and counts no
 *  XP income. */
export const planRaidSettingsMock = {
  useStoredPlanRaidSettings: () => ({
    raid: defaultPlanRaidSettings,
    ready: true,
  }),
  useRaidLocationRules: () => null,
  useXpPerDay: () => ({ status: "ready", data: null, retry: () => {} }),
  withLocationRules: <T>(items: T) => items,
  withShardLocationRules: <T>(items: T) => items,
}
