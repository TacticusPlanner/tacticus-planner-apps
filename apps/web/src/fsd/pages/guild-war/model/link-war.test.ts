import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"
import type { LinkGuildWarMapZone } from "@workspace/link-extractor"

import type { StoredLinkWarMap } from "@/entities/guild-war/war"
import { required } from "@/shared/lib"

import { linkMapOf, warBoardId } from "./link-war"
import type { GuildWar } from "./types"

const seasonA = required(guildWarFixture[0], "season A")
const GAME_WAR = "guild_war_20261211_0140"

const zone = (
  row: number,
  column: number,
  zoneType: string | null,
  boardId: string | null
): LinkGuildWarMapZone => ({
  row,
  column,
  zoneType,
  boardId,
  revealed: zoneType !== null,
  buffs: [],
  halves: [],
})

// The fixture's three Frontline copies each have their own board.
const stored = {
  fileWrittenAt: "2026-12-11T10:00:00Z",
  map: {
    gameWarId: GAME_WAR,
    boards: [
      { zoneType: "Trenches1", boardId: "PVP_desert_10", spawnPointsSet: 1 },
      { zoneType: "Trenches2", boardId: "C1_15", spawnPointsSet: 1 },
      { zoneType: "Trenches3", boardId: "MC1_31", spawnPointsSet: 1 },
      { zoneType: "Armoury", boardId: "EC1_09", spawnPointsSet: 1 },
    ],
    enemy: {
      zones: [
        zone(0, 0, "Trenches1", "PVP_desert_10"),
        zone(0, 1, "Trenches2", "C1_15"),
        zone(0, 2, "Trenches3", "MC1_31"),
        zone(1, 0, "Armoury", "EC1_09"),
        zone(1, 1, null, null),
      ],
    },
  },
} as unknown as StoredLinkWarMap

const war = (gameWarId: string | null) =>
  ({
    sync: gameWarId ? { gameWarId } : null,
  }) as unknown as GuildWar

describe("linkMapOf", () => {
  it("is the stored map only for the war it shows", () => {
    expect(linkMapOf(stored, war(GAME_WAR))).toBe(stored)
    expect(linkMapOf(stored, war("guild_war_other"))).toBeNull()
    expect(linkMapOf(stored, war(null))).toBeNull()
  })
})

const board = (
  zoneId: string | null,
  cell: { row: number; column: number } | null
) => warBoardId(stored, war(GAME_WAR), seasonA, zoneId, cell)

describe("warBoardId", () => {
  it("takes the board of the copy at the attacked cell", () => {
    // The form names every Frontline copy by its first one.
    expect(board("Trenches1", { row: 0, column: 1 })).toBe("C1_15")
    expect(board("Trenches1", { row: 0, column: 2 })).toBe("MC1_31")
    expect(board("Trenches1", { row: 0, column: 0 })).toBe("PVP_desert_10")
  })

  it("gives no board without a cell when the copies differ", () => {
    expect(board("Trenches1", null)).toBeNull()
  })

  it("gives the board without a cell when the kind has one copy", () => {
    expect(board("Armoury", null)).toBe("EC1_09")
  })

  it("ignores a cell holding another kind or a hidden zone", () => {
    expect(board("Armoury", { row: 0, column: 1 })).toBe("EC1_09")
    expect(board("Trenches1", { row: 1, column: 1 })).toBeNull()
  })

  it("gives nothing for another war's map or no zone", () => {
    expect(
      warBoardId(stored, war("guild_war_other"), seasonA, "Armoury", null)
    ).toBeNull()
    expect(board(null, null)).toBeNull()
  })
})
