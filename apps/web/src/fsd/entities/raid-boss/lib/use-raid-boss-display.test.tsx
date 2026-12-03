import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const names: Record<string, string> = {
  GuildBoss3Minion3NecroMenhir: "Menhir",
  GuildBoss3Minion2NecroHapthatra: "Hapthatra",
  GuildBoss3Minion1NecroMesophet: "Mesophet",
  GuildBoss5MiniBoss2DeathBlightbringer: "Blightbringer",
}

vi.mock("./use-raid-boss-labels", () => ({
  useRaidBossLabels: () => ({
    bossName: (id: string, fallback: string) => names[id] ?? fallback,
    hasBossName: (id: string) => id in names,
  }),
}))
vi.mock("@/shared/local-data", () => ({
  toById: (records: unknown) => records,
  useCatalogDataset: () => ({
    status: "ready",
    data: new Map([["deathBlightbringer", { name: "Corrodius" }]]),
  }),
}))

import { sharedPrimeSide } from "./encounter-unit"
import { useRaidBossDisplay } from "./use-raid-boss-display"

describe("useRaidBossDisplay", () => {
  it("names a prime that is a playable character by its in-game name", () => {
    const { result } = renderHook(() => useRaidBossDisplay())

    expect(result.current.name("GuildBoss5MiniBoss2DeathBlightbringer")).toBe(
      "Corrodius"
    )
    expect(result.current.name("GuildBoss3Minion3NecroMenhir")).toBe("Menhir")
  })

  it("tells Silent King's two Menhir primes apart by their side", () => {
    const { result } = renderHook(() => useRaidBossDisplay())

    expect(
      result.current.encounterName("GuildBoss3Minion3NecroMenhir", 1)
    ).toBe("Menhir – Hapthatra")
    expect(
      result.current.encounterName("GuildBoss3Minion3NecroMenhir", 2)
    ).toBe("Menhir – Mesophet")
    expect(
      result.current.encounterName("GuildBoss5MiniBoss2DeathBlightbringer", 2)
    ).toBe("Corrodius")
  })
})

describe("sharedPrimeSide", () => {
  it("is only set for a shared prime on a side", () => {
    expect(sharedPrimeSide("GuildBoss3Minion3NecroMenhir", 0)).toBeUndefined()
    expect(
      sharedPrimeSide("GuildBoss5MiniBoss2DeathBlightbringer", 1)
    ).toBeUndefined()
  })
})
