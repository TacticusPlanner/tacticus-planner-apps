import { describe, expect, it } from "vitest"

import {
  isStaleGameFile,
  offenseView,
  unloggedAttacks,
  warResults,
} from "./offense-mode"
import type { GuildWar } from "./types"

const war = (tokensUsed: number, results: ("won" | "lost")[]) =>
  ({
    tokensUsed,
    attacks: results.map((result) => ({ result })),
  }) as unknown as GuildWar

describe("offenseView", () => {
  it("is Auto on a PC with Link until Link or the file is missing", () => {
    const base = { mode: "auto", linkAvailable: true, synced: true } as const

    expect(offenseView({ ...base, status: "synced" })).toEqual({
      auto: true,
      fallback: false,
    })
    expect(offenseView({ ...base, status: "notRunning" })).toEqual({
      auto: false,
      fallback: true,
    })
    expect(offenseView({ ...base, status: "noGameFile" }).fallback).toBe(true)
    expect(offenseView({ ...base, mode: "manual", status: "idle" }).auto).toBe(
      false
    )
  })

  it("shows a synced war read-only on a device without Link", () => {
    const base = {
      mode: "manual",
      linkAvailable: false,
      status: "idle",
    } as const

    expect(offenseView({ ...base, synced: true }).auto).toBe(true)
    expect(offenseView({ ...base, synced: false }).auto).toBe(false)
  })
})

describe("war counts", () => {
  it("counts every used token not won as lost in Auto", () => {
    expect(warResults(war(5, ["won", "won", "lost"]), true)).toEqual({
      won: 2,
      lost: 3,
    })
    expect(warResults(war(5, ["won", "won", "lost"]), false)).toEqual({
      won: 2,
      lost: 1,
    })
    expect(unloggedAttacks(war(5, ["won", "won", "lost"]))).toBe(2)
    expect(unloggedAttacks(war(1, ["won", "won"]))).toBe(0)
  })

  it("calls a game file over 30 minutes old stale", () => {
    const now = Date.parse("2026-12-11T12:00:00Z")

    expect(isStaleGameFile("2026-12-11T11:20:00Z", now)).toBe(true)
    expect(isStaleGameFile("2026-12-11T11:45:00Z", now)).toBe(false)
    expect(isStaleGameFile(undefined, now)).toBe(false)
  })
})
