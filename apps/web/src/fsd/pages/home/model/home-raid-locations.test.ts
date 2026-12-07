import { describe, expect, it } from "vitest"

import { todayEnergyUsage } from "@/features/daily-raids"
import { ready } from "@/test/fixtures/daily-raids"

import { homeRaidLocations } from "./home-raid-locations"

describe("homeRaidLocations", () => {
  // Dailies > Today's glance reads the same `todayEnergyUsage` (today-view-model.test.ts), so both
  // show the same total for the same plan.
  it.each([
    { dailyEnergy: 288, realEnergyUsedToday: 120 },
    { dailyEnergy: 288, realEnergyUsedToday: 300 },
    { dailyEnergy: 0, realEnergyUsedToday: 400 },
  ])(
    "reads today's energy total as Today does ($realEnergyUsedToday of $dailyEnergy)",
    (energy) => {
      const raids = ready(energy)

      expect(homeRaidLocations(raids).energy).toEqual(todayEnergyUsage(raids))
    }
  )
})
