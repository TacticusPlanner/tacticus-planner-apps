import { storedPreference, useStoredFlag } from "@/shared/lib"

/** The order the token plan reads in: most points (the planner's order), safe clears first
 *  (spec: Safe-first order), or Missions. */
export type TokenPlanOrder = "points" | "safeFirst" | "missions"

/** Where the Order switch is remembered per device; the Next token card, the Token plan and the
 *  plan wizard share it. Missions keeps its flag from before Safe first was added. */
const MISSIONS_ORDER = storedPreference("legendaryEvents", "missionsOrder")
const SAFE_FIRST_ORDER = storedPreference("legendaryEvents", "safeFirstOrder")

/** The shared Order switch state. */
export function useTokenPlanOrder(): [
  TokenPlanOrder,
  (order: TokenPlanOrder) => void,
] {
  const [missions, setMissions] = useStoredFlag(MISSIONS_ORDER, false)
  const [safeFirst, setSafeFirst] = useStoredFlag(SAFE_FIRST_ORDER, false)
  const order: TokenPlanOrder = missions
    ? "missions"
    : safeFirst
      ? "safeFirst"
      : "points"
  return [
    order,
    (next) => {
      setMissions(next === "missions")
      setSafeFirst(next === "safeFirst")
    },
  ]
}
