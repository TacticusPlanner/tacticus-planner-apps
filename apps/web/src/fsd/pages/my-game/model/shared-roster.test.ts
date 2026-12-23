import { describe, expect, it } from "vitest"

import type { SharedRoster } from "@/entities/account"
import { ApiError } from "@/shared/api"

import { defaultCollectionQuery } from "./collection-query"
import {
  asSharedCollectionRoster,
  shareLinkFailure,
  sharedRosterFailure,
  sharedRosterQuery,
} from "./shared-roster"

const shared: SharedRoster = {
  playerName: "Ragnar",
  syncedAt: "2026-12-12T10:00:00Z",
  roster: {
    takenAt: "2026-12-12T10:00:00Z",
    catalogVersion: "1.40",
    characters: [
      {
        unitId: "ultraTigurius",
        rank: "Diamond3",
        progressionIndex: 11,
        xp: 1000,
        xpLevel: 50,
        shards: 12,
        mythicShards: 0,
        abilities: [{ abilityId: "StormOfWrath", level: 50 }],
        appliedUpgradeSlots: [0, 1],
        equippedItems: [],
      },
    ],
    mows: [],
  },
} as unknown as SharedRoster

describe("sharedRosterFailure", () => {
  it("reads a 404 as a link that does not work", () => {
    expect(sharedRosterFailure(new ApiError(404, "Not found"))).toEqual({
      kind: "notFound",
    })
  })

  it("keeps a 429's Retry-After", () => {
    expect(
      sharedRosterFailure(
        new ApiError(429, "Too many", { retryAfterSeconds: 30 })
      )
    ).toEqual({ kind: "rateLimited", retryAfterSeconds: 30 })
  })

  it("reads anything else as a failure to retry", () => {
    expect(sharedRosterFailure(new ApiError(503, "Down"))).toEqual({
      kind: "failed",
    })
    expect(sharedRosterFailure(new TypeError("offline"))).toEqual({
      kind: "failed",
    })
  })
})

describe("asSharedCollectionRoster", () => {
  it("lists the shared units as the Collection's roster", () => {
    const roster = asSharedCollectionRoster(shared)
    expect(roster.characters.map((unit) => unit.unitId)).toEqual([
      "ultraTigurius",
    ])
    expect(roster.mows).toEqual([])
  })
})

describe("sharedRosterQuery", () => {
  it("drops the quick filter, teams and Has goals, which read the viewer's own data", () => {
    expect(
      sharedRosterQuery({
        ...defaultCollectionQuery,
        quick: "needToAscend",
        teams: ["team-1"],
        hasGoals: true,
        search: "tig",
      })
    ).toEqual({ ...defaultCollectionQuery, search: "tig" })
  })

  it("keeps the same query when there is nothing to drop", () => {
    const query = { ...defaultCollectionQuery, search: "tig" }
    expect(sharedRosterQuery(query)).toBe(query)
  })
})

describe("shareLinkFailure", () => {
  it("names a roster that never synced", () => {
    expect(
      shareLinkFailure(
        new ApiError(409, "Sync first", { issueCode: "playerDataNotSynced" })
      )
    ).toBe("notSynced")
    expect(shareLinkFailure(new ApiError(500, "Boom"))).toBe("failed")
  })
})
