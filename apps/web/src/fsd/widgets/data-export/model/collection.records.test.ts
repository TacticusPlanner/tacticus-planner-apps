import type {
  CharacterStorageModel,
  MowStorageModel,
} from "@workspace/game-catalog"
import type { PlayerDataChunkDto } from "@workspace/player-data"
import { describe, expect, it } from "vitest"

import { buildCollection } from "./collection.records"
import type { CollectionInputs } from "./collection.records"
import { idNames } from "./export-names"
import type { ExportNames } from "./export-names"

const names: ExportNames = {
  ...idNames,
  unit: (kind, unitId) =>
    ({
      ultraTitus: "Titus",
      ultraCalgar: "Calgar",
      tauRazorshark: "Razorshark",
    })[unitId] ?? `${kind}:${unitId}`,
  faction: (factionId) => `Faction ${factionId}`,
  equipment: (equipmentId) => `Item ${equipmentId}`,
}

const catalogCharacters = new Map([
  ["ultraTitus", { faction: "Ultramarines", alliance: "Imperial" }],
  ["ultraCalgar", { faction: "Ultramarines", alliance: "Imperial" }],
]) as unknown as ReadonlyMap<string, CharacterStorageModel>

const catalogMows = new Map([
  ["tauRazorshark", { faction: "Tau", alliance: "Xenos" }],
]) as unknown as ReadonlyMap<string, MowStorageModel>

const character = {
  unitId: "ultraTitus",
  progressionIndex: "Legendary:RedFourStars",
  rank: "Diamond1",
  xpLevel: 45,
  xp: 1200,
  shards: 30,
  mythicShards: 2,
  abilities: [
    { abilityId: "active", level: 40 },
    { abilityId: "passive", level: 38 },
  ],
  appliedUpgradeSlots: [0, 1, 2],
  equippedItems: [{ slotId: "Slot1", equipmentId: "I_Crit_L001", level: 7 }],
}

function inputs(overrides: Partial<CollectionInputs> = {}): CollectionInputs {
  return {
    characters: [character] as unknown as PlayerDataChunkDto<"characters">,
    mows: [
      {
        unitId: "tauRazorshark",
        progressionIndex: "Epic:RedOneStar",
        xpLevel: 1,
        xp: 0,
        shards: 5,
        mythicShards: 0,
        abilities: [{ abilityId: "primary", level: 10 }],
      },
    ] as unknown as PlayerDataChunkDto<"mows">,
    shards: [
      { unitId: "ultraCalgar", amount: 37, mythicAmount: 0 },
      { unitId: "ultraTitus", amount: 0, mythicAmount: 0 },
    ] as unknown as PlayerDataChunkDto<"inventory-shards">,
    catalogCharacters,
    catalogMows,
    ...overrides,
  }
}

describe("buildCollection", () => {
  it("writes a Legendary Diamond 1 character with ids, names, progression and equipment", () => {
    const [titus] = buildCollection(inputs(), names).characters
    expect(titus).toEqual({
      kind: "character",
      unitId: "ultraTitus",
      name: "Titus",
      factionId: "Ultramarines",
      factionName: "Faction Ultramarines",
      alliance: "Imperial",
      owned: true,
      rarity: "Legendary",
      stars: "RedFourStars",
      starsLevel: 9,
      rank: "Diamond1",
      level: 45,
      xp: 1200,
      shards: 30,
      mythicShards: 2,
      abilities: [
        { abilityId: "active", level: 40 },
        { abilityId: "passive", level: 38 },
      ],
      upgradesApplied: 3,
      equipment: [
        {
          slotId: "Slot1",
          equipmentId: "I_Crit_L001",
          name: "Item I_Crit_L001",
          level: 7,
        },
      ],
    })
  })

  it("counts each applied upgrade slot once", () => {
    const { characters } = buildCollection(
      inputs({
        characters: [
          { ...character, appliedUpgradeSlots: [0, 1, 1, 2, 2, 3, 4, 5] },
        ] as unknown as PlayerDataChunkDto<"characters">,
      }),
      names
    )
    expect(characters[0]?.upgradesApplied).toBe(6)
  })

  it("writes a MoW without rank, upgrades or equipment", () => {
    const [mow] = buildCollection(inputs(), names).mows
    expect(mow).toMatchObject({
      kind: "mow",
      unitId: "tauRazorshark",
      name: "Razorshark",
      alliance: "Xenos",
      rarity: "Epic",
      rank: null,
      upgradesApplied: null,
      equipment: [],
    })
  })

  it("lists units with shards but not owned, leaving out empty shard entries", () => {
    const { lockedUnits } = buildCollection(inputs(), names)
    expect(lockedUnits).toHaveLength(1)
    expect(lockedUnits[0]).toMatchObject({
      kind: "character",
      unitId: "ultraCalgar",
      owned: false,
      rarity: null,
      shards: 37,
      mythicShards: 0,
    })
  })

  it("marks a locked unit as a MoW when the catalog lists it as one", () => {
    const { lockedUnits } = buildCollection(
      inputs({
        mows: [] as unknown as PlayerDataChunkDto<"mows">,
        shards: [
          { unitId: "tauRazorshark", amount: 0, mythicAmount: 3 },
        ] as unknown as PlayerDataChunkDto<"inventory-shards">,
      }),
      names
    )
    expect(lockedUnits[0]).toMatchObject({ kind: "mow", mythicShards: 3 })
  })

  it("leaves out owned units that hold spare shards", () => {
    const { lockedUnits } = buildCollection(
      inputs({
        shards: [
          { unitId: "ultraTitus", amount: 12, mythicAmount: 0 },
          { unitId: "tauRazorshark", amount: 4, mythicAmount: 1 },
        ] as unknown as PlayerDataChunkDto<"inventory-shards">,
      }),
      names
    )
    expect(lockedUnits).toEqual([])
  })

  it("sorts by display name", () => {
    const { characters } = buildCollection(
      inputs({
        characters: [
          character,
          { ...character, unitId: "ultraCalgar" },
        ] as unknown as PlayerDataChunkDto<"characters">,
      }),
      names
    )
    expect(characters.map((unit) => unit.name)).toEqual(["Calgar", "Titus"])
  })

  it("is empty without roster chunks", () => {
    expect(
      buildCollection(
        inputs({ characters: null, mows: null, shards: null }),
        names
      )
    ).toEqual({ characters: [], mows: [], lockedUnits: [] })
  })
})
