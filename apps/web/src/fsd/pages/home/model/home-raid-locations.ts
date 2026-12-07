import {
  flattenTodayLocations,
  selectTodayRaids,
  todayEnergyUsage,
} from "@/features/daily-raids"
import type { DailyRaidsViewModel } from "@/features/daily-raids"

/** Daily raids' rows on Home: today's plan, or the Bonus Raids once they take its place (as on
 *  Today: the daily energy limit is spent, or every plan node is raided out), one row per
 *  location, with today's energy used of the daily energy that Today's glance shows. */
export function homeRaidLocations(
  raids: Extract<DailyRaidsViewModel, { status: "ready" }>
) {
  const selection = selectTodayRaids({
    todayEntries: raids.today.entries,
    bonusEntries: raids.bonus.entries,
    raidsLeftTodayEntries: raids.raidsLeftToday.entries,
    attemptsLeftByBattle: raids.attemptsLeftByBattle,
    dailyEnergy: raids.dailyEnergy,
    realEnergyUsedToday: raids.realEnergyUsedToday,
  })
  const locations = flattenTodayLocations(
    selection.bonusReplacesPlan
      ? selection.bonusEntries
      : selection.planEntries,
    raids.attemptsLeftByBattle
  )
  return { selection, locations, energy: todayEnergyUsage(raids) }
}
