import { describe, expect, it } from "vitest"

import {
  isStaleGameFile,
  isSyncLive,
  lastSyncedAt,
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
  it("is Auto on a PC with Link for a live synced war until Link, the file or its war is missing", () => {
    const base = { mode: "auto", linkAvailable: true, liveSync: true } as const

    expect(offenseView({ ...base, status: "synced" })).toEqual({
      auto: true,
      fallback: false,
    })
    expect(offenseView({ ...base, status: "notRunning" })).toEqual({
      auto: false,
      fallback: true,
    })
    expect(offenseView({ ...base, status: "noGameFile" }).fallback).toBe(true)
    expect(offenseView({ ...base, status: "warUnreadable" }).fallback).toBe(
      true
    )
    expect(offenseView({ ...base, mode: "manual", status: "idle" }).auto).toBe(
      false
    )
  })

  it("locks nothing while no live war came from the game", () => {
    const base = { mode: "auto", linkAvailable: true, liveSync: false } as const

    for (const status of [
      "idle",
      "synced",
      "otherAccount",
      "failed",
      "badFile",
      "noLiveWar",
    ] as const) {
      expect(offenseView({ ...base, status })).toEqual({
        auto: false,
        fallback: false,
      })
    }
  })

  it("keeps a live synced war read-only after a failed or foreign sync", () => {
    const base = { mode: "auto", linkAvailable: true, liveSync: true } as const

    expect(offenseView({ ...base, status: "otherAccount" }).auto).toBe(true)
    expect(offenseView({ ...base, status: "failed" }).auto).toBe(true)
  })

  it("shows a live synced war read-only on a device without Link", () => {
    const base = {
      mode: "manual",
      linkAvailable: false,
      status: "idle",
    } as const

    expect(offenseView({ ...base, liveSync: true }).auto).toBe(true)
    expect(offenseView({ ...base, liveSync: false }).auto).toBe(false)
  })
})

const now = Date.parse("2026-12-11T12:00:00Z")
const synced = (endsAt: string) => ({ sync: { endsAt } }) as unknown as GuildWar

describe("isSyncLive", () => {
  it("is live until the game's end of the war", () => {
    expect(isSyncLive(synced("2026-12-12T09:00:00Z"), now)).toBe(true)
    expect(isSyncLive(synced("2026-12-11T11:00:00Z"), now)).toBe(false)
    expect(isSyncLive({ sync: null } as unknown as GuildWar, now)).toBe(false)
    expect(isSyncLive(null, now)).toBe(false)
  })
})

describe("lastSyncedAt", () => {
  const war = { sync: { syncedAt: "2026-12-11T10:00:00Z" } } as GuildWar

  it("takes the later of the war's last write and the last check", () => {
    expect(lastSyncedAt(war, "2026-12-11T11:00:00Z")).toBe(
      "2026-12-11T11:00:00Z"
    )
    expect(lastSyncedAt(war, "2026-12-11T09:00:00Z")).toBe(
      "2026-12-11T10:00:00Z"
    )
    expect(lastSyncedAt(war, null)).toBe("2026-12-11T10:00:00Z")
    expect(lastSyncedAt(null, "2026-12-11T11:00:00Z")).toBe(
      "2026-12-11T11:00:00Z"
    )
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
