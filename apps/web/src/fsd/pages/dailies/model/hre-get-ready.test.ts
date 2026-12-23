import { describe, expect, it } from "vitest"
import { globalValuesFixture } from "@workspace/game-catalog/testing"

import { pickRefill, toEnergyRules, toTokenRows } from "./hre-get-ready"

describe("toEnergyRules", () => {
  it("offers no refill, the ad, then each Blackstone refill on top", () => {
    const rules = toEnergyRules([globalValuesFixture])
    const [none, ad, first] = rules?.refills ?? []

    expect(none).toEqual({ key: "none", energy: 0, gems: [] })
    expect(ad).toMatchObject({ key: "ad", gems: [] })
    expect(ad?.energy).toBeGreaterThan(0)
    expect(first?.gems).toHaveLength(1)
    expect(first?.key).toBe(`${first?.gems[0]}`)
    expect(first?.energy).toBeGreaterThan(ad?.energy ?? 0)
  })

  it("waits for the dataset", () => {
    expect(toEnergyRules([])).toBeNull()
  })
})

describe("toTokenRows", () => {
  it("leaves out a mode without tokens", () => {
    const bucket = (max: number) => ({
      current: max,
      max,
      nextTokenInSeconds: 0,
      regenDelayInSeconds: 3600,
    })
    const times = { syncedAtMs: 0, nowMs: 0, eventStartMs: 86_400_000 }
    const rows = toTokenRows({ arena: bucket(15), guildRaid: bucket(0) }, times)
    expect(rows.map(({ mode }) => mode)).toEqual(["arena"])
    expect(toTokenRows({ arena: null, guildRaid: null }, times)).toEqual([])
  })
})

describe("pickRefill", () => {
  const refills = ["none", "ad", "25", "50", "100"].map((key, index) => ({
    key,
    energy: index * 50,
    gems: [],
  }))

  it("keeps the saved choice, else the usual one", () => {
    expect(pickRefill(refills, "ad")?.key).toBe("ad")
    expect(pickRefill(refills, null)?.key).toBe("50")
    expect(pickRefill(refills, "gone")?.key).toBe("50")
    expect(pickRefill(refills.slice(0, 2), null)?.key).toBe("none")
  })
})
