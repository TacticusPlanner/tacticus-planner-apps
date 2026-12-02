import { describe, expect, it } from "vitest"
import {
  battleIdSchema,
  campaignIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"
import type { BattleId } from "@workspace/game-domain"

import type { Battle, FarmLocation } from "@/shared/lib"

import {
  buildCheaperThanElite,
  cheaperThanEliteKey,
} from "./cheaper-than-elite"

const id = (value: string) => battleIdSchema.parse(value)

const battle = (type: string, energyCost: number): Battle => ({
  campaignGroupId: campaignIdSchema.parse("campaign1"),
  type,
  challenge: false,
  nodeNumber: 1,
  battleIndex: 0,
  energyCost,
  dailyAttempts: type.startsWith("Elite") ? 6 : 10,
})

const drop = (
  battleId: BattleId,
  effectiveRate: number,
  isMythic = false
): FarmLocation => ({
  battleId,
  guaranteed: false,
  effectiveRate,
  numerator: null,
  denominator: null,
  isMythic,
})

const normal = id("I19")
const elite = id("IE40")
const mirror = id("M7")

describe("buildCheaperThanElite", () => {
  it("lists a non-Elite node cheaper per item than the cheapest raidable Elite node", () => {
    const battlesById = new Map([
      [normal, battle("Standard", 5)],
      [elite, battle("Elite", 10)],
    ])
    const result = buildCheaperThanElite({
      // 5 / 0.4 = 12.5 energy per item against 10 / 0.6 = 16.67 at the Elite node.
      upgrades: [
        {
          id: upgradeIdSchema.parse("purity-seal"),
          farmLocations: [drop(normal, 0.4), drop(elite, 0.6)],
        },
      ],
      characters: [],
      battlesById,
    })

    expect(result.get(cheaperThanEliteKey(normal, "purity-seal"))).toEqual({
      energyPerItem: 12.5,
      eliteEnergyPerItem: 16.67,
    })
    expect(result.has(cheaperThanEliteKey(elite, "purity-seal"))).toBe(false)
  })

  it("lists nothing when the Elite node is as cheap or cheaper, or not raidable", () => {
    const upgrades = [
      {
        id: upgradeIdSchema.parse("tie"),
        farmLocations: [drop(normal, 0.5), drop(elite, 1)],
      },
      {
        id: upgradeIdSchema.parse("elite-wins"),
        farmLocations: [drop(normal, 0.2), drop(elite, 1)],
      },
      {
        id: upgradeIdSchema.parse("locked-elite"),
        farmLocations: [drop(normal, 0.5), drop(id("X"), 1)],
      },
    ]
    const result = buildCheaperThanElite({
      upgrades,
      characters: [],
      battlesById: new Map([
        [normal, battle("Standard", 5)],
        [elite, battle("Elite", 10)],
      ]),
    })

    expect(result.size).toBe(0)
  })

  it("compares shards with Elite Mirror nodes, keeping mythic shards apart", () => {
    const result = buildCheaperThanElite({
      upgrades: [],
      characters: [
        {
          id: "unit-1",
          shardLocations: [
            drop(mirror, 1),
            drop(elite, 1),
            drop(normal, 1, true),
          ],
        },
      ],
      battlesById: new Map([
        [mirror, battle("Mirror", 6)],
        [elite, battle("EliteMirror", 12)],
        [normal, battle("Standard", 5)],
      ]),
    })

    expect([...result.keys()]).toEqual([
      cheaperThanEliteKey(mirror, "shard:unit-1"),
    ])
  })
})
