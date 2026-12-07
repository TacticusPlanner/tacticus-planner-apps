import { isEnergyLimitReached } from "./select-today-raids"

export type TodayEnergyUsage = {
  /** Real, account-wide energy spent today per synced attempts. */
  used: number
  /** The Planning Settings daily energy limit; 0 or less means no limit. */
  daily: number
  /** `used` as a percentage of `daily`, not capped at 100; 0 with no limit. */
  percent: number
  /** Today's spend has reached the daily limit (Bonus Raids then take the plan's place). */
  overLimit: boolean
}

/**
 * Today's energy against the daily energy, read once from the ready raids so Dailies > Today's
 * glance and the Home raids card show the same numbers (daily-raids-today / home-raids-widget
 * specs).
 */
export function todayEnergyUsage({
  dailyEnergy,
  realEnergyUsedToday,
}: {
  dailyEnergy: number
  realEnergyUsedToday: number
}): TodayEnergyUsage {
  return {
    used: realEnergyUsedToday,
    daily: dailyEnergy,
    percent: dailyEnergy > 0 ? (realEnergyUsedToday / dailyEnergy) * 100 : 0,
    overLimit: isEnergyLimitReached(dailyEnergy, realEnergyUsedToday),
  }
}
