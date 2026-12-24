import { describe, expect, it } from "vitest"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"

import type { FarmLocation } from "@/shared/lib"

import {
  buildRaidLocationRules,
  isLocationAllowed,
  RAID_MATERIALS,
  withLocationAllowed,
  withLocationRules,
  withShardLocationRules,
} from "./raid-location-rules"

const battle = (id: string, type: string, campaignGroupId = "campaign2") =>
  ({ id, type, campaignGroupId, energyCost: 10 }) as CampaignBattleStorageModel
const battles = [
  battle("E1", "Elite"),
  battle("N1", "Standard"),
  battle("S1", "Standard", "eventCampaign1"),
]
const definitions = [
  { groupId: "campaign2", releaseType: "standard" },
  { groupId: "eventCampaign1", releaseType: "event" },
] as CampaignDefinitionStorageModel[]

const locations = ["E1", "N1", "S1"].map(
  (battleId) => ({ battleId }) as FarmLocation
)
const excludedIds = (marked: readonly FarmLocation[] | undefined) =>
  marked?.filter((entry) => entry.excluded).map((entry) => entry.battleId)

describe("raid locations matrix", () => {
  it("has a row for every rarity and one for shards", () => {
    expect(RAID_MATERIALS).toEqual([
      "Common",
      "Uncommon",
      "Rare",
      "Epic",
      "Legendary",
      "Mythic",
      "Shard",
    ])
  })

  it("rules out and allows one cell at a time", () => {
    const cell = { material: "Common", campaignType: "Elite" } as const
    const other = { material: "Shard", campaignType: "Elite" } as const
    const both = withLocationAllowed(
      withLocationAllowed([other], cell, false),
      cell,
      false
    )
    expect(both).toEqual([other, cell])
    expect(isLocationAllowed(both, cell)).toBe(false)
    expect(withLocationAllowed(both, cell, true)).toEqual([other])
    expect(isLocationAllowed([other], cell)).toBe(true)
  })
})

describe("raid location rules", () => {
  it("are none while everything is allowed or the catalog is not loaded", () => {
    const cell = { material: "Common", campaignType: "Elite" } as const
    expect(buildRaidLocationRules([], battles, definitions)).toBeNull()
    expect(buildRaidLocationRules([cell], undefined, definitions)).toBeNull()
  })

  it("mark only that rarity's locations of the ruled out type", () => {
    const rules = buildRaidLocationRules(
      [
        { material: "Common", campaignType: "Elite" },
        { material: "Common", campaignType: "Standard" },
      ],
      battles,
      definitions
    )
    const marked = withLocationRules(
      new Map([
        ["common", { rarity: "Common" as const, farmLocations: locations }],
        ["rare", { rarity: "Rare" as const, farmLocations: locations }],
      ]),
      rules
    )
    // "Standard" is the campaign event's track; the base campaign's battles are "Normal".
    expect(excludedIds(marked.get("common")?.farmLocations)).toEqual([
      "E1",
      "S1",
    ])
    expect(excludedIds(marked.get("rare")?.farmLocations)).toEqual([])
  })

  it("mark shard locations only from the Shards row", () => {
    const characters = new Map([["hero", { shardLocations: locations }]])
    const common = buildRaidLocationRules(
      [{ material: "Common", campaignType: "Elite" }],
      battles,
      definitions
    )
    expect(withShardLocationRules(characters, common)).toBe(characters)

    const shard = buildRaidLocationRules(
      [{ material: "Shard", campaignType: "Elite" }],
      battles,
      definitions
    )
    expect(
      excludedIds(
        withShardLocationRules(characters, shard).get("hero")?.shardLocations
      )
    ).toEqual(["E1"])
  })
})
