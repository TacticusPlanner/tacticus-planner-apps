import type { BattleId } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import {
  groupConsecutiveByCampaign,
  groupRowsByUpgradeCampaign,
  groupScheduleByCampaign,
  locationNodeNumber,
} from "./campaign-groups"

// Battle id "<campaign>:<node>": the campaign is the part before the colon.
const battle = (id: string) => id as BattleId
const campaignOf = (battleId: BattleId) =>
  battleId.split(":", 1)[0] || undefined

type Entry = { battleId: BattleId }
const resource = (resourceId: string, ...battles: string[]) => ({
  resourceId,
  entries: battles.map((id): Entry => ({ battleId: battle(id) })),
})

const shape = (groups: ReturnType<typeof groupScheduleByCampaign<Entry>>) =>
  groups.map((group) => ({
    campaign: group.campaignKey,
    rows: group.items.map(
      ({ resourceId, entry }) => `${entry.battleId}/${resourceId}`
    ),
  }))

describe("groupScheduleByCampaign", () => {
  it("keeps each band's rows together, so a lower band never joins a higher band's campaign group", () => {
    const bands = new Map([
      ["A", 4],
      ["C", 3],
      ["B", 0],
    ])
    const resources = [
      resource("A", "indo:1", "cadia:2"),
      resource("C", "cadia:4"),
      resource("B", "indo:3"),
    ]

    // Without bands, B (indo) joins A's indo group and shows before C.
    expect(shape(groupScheduleByCampaign(resources, campaignOf))).toEqual([
      { campaign: "indo", rows: ["indo:1/A", "indo:3/B"] },
      { campaign: "cadia", rows: ["cadia:2/A", "cadia:4/C"] },
    ])
    expect(
      shape(
        groupScheduleByCampaign(
          resources,
          campaignOf,
          undefined,
          (resourceId) => bands.get(resourceId) ?? -1
        )
      )
    ).toEqual([
      { campaign: "indo", rows: ["indo:1/A"] },
      { campaign: "cadia", rows: ["cadia:2/A", "cadia:4/C"] },
      { campaign: "indo", rows: ["indo:3/B"] },
    ])
  })

  it("lists every campaign once, even when its upgrades are far apart in priority order", () => {
    // REQ-364: B shares no campaign with A, and used to split A's campaigns from C's and D's.
    const groups = groupScheduleByCampaign(
      [
        resource("A", "ime:11", "oe:12"),
        resource("B", "shme:28", "ie:9"),
        resource("C", "oe:25", "ime:23"),
        resource("D", "ie:34"),
        resource("E", "foce:1"),
      ],
      campaignOf
    )
    expect(shape(groups)).toEqual([
      { campaign: "ime", rows: ["ime:11/A", "ime:23/C"] },
      { campaign: "oe", rows: ["oe:12/A", "oe:25/C"] },
      { campaign: "shme", rows: ["shme:28/B"] },
      { campaign: "ie", rows: ["ie:9/B", "ie:34/D"] },
      { campaign: "foce", rows: ["foce:1/E"] },
    ])
  })

  it("orders groups by their campaign's first upgrade and rows by priority", () => {
    const groups = groupScheduleByCampaign(
      [
        resource("r1", "she:38", "shme:4"),
        resource("r2", "she:37", "shme:3"),
        resource("r3", "she:22"),
        resource("r4", "ie:15"),
        resource("r5", "shme:27"),
      ],
      campaignOf
    )
    expect(shape(groups)).toEqual([
      { campaign: "she", rows: ["she:38/r1", "she:37/r2", "she:22/r3"] },
      { campaign: "shme", rows: ["shme:4/r1", "shme:3/r2", "shme:27/r5"] },
      { campaign: "ie", rows: ["ie:15/r4"] },
    ])
  })

  it("lets a lower band's row join the group right above it, wherever it sits in its band", () => {
    const groups = groupScheduleByCampaign(
      [
        resource("mythic", "a:1", "b:1"),
        resource("rare1", "c:1"),
        resource("rare2", "b:2", "a:2"),
      ],
      campaignOf,
      undefined,
      (resourceId) => (resourceId === "mythic" ? 5 : 2)
    )
    expect(shape(groups)).toEqual([
      { campaign: "a", rows: ["a:1/mythic"] },
      { campaign: "b", rows: ["b:1/mythic", "b:2/rare2"] },
      { campaign: "c", rows: ["c:1/rare1"] },
      { campaign: "a", rows: ["a:2/rare2"] },
    ])
  })

  it("keeps a battle the catalog cannot place in a group of its own", () => {
    const groups = groupScheduleByCampaign(
      [resource("r1", ":1"), resource("r2", ":2")],
      campaignOf
    )
    expect(shape(groups)).toEqual([
      { campaign: undefined, rows: [":1/r1"] },
      { campaign: undefined, rows: [":2/r2"] },
    ])
  })

  it("drops hidden rows and a location listed twice for one upgrade, and keeps each row's upgrade entries", () => {
    const r1 = {
      resourceId: "r1",
      entries: [
        { battleId: battle("a:1") },
        { battleId: battle("a:2") },
        { battleId: battle("a:1") },
      ],
    }
    const groups = groupScheduleByCampaign(
      [r1],
      campaignOf,
      (entry) => entry.battleId !== battle("a:2")
    )
    expect(shape(groups)).toEqual([{ campaign: "a", rows: ["a:1/r1"] }])
    expect(groups[0]?.items[0]?.resourceEntries).toBe(r1.entries)
  })
})

describe("groupConsecutiveByCampaign", () => {
  it("groups runs of one campaign without reordering", () => {
    const groups = groupConsecutiveByCampaign(
      ["ome:26", "ime:7", "ime:38", "ome:15", "ome:21", "ome:39", ":x", ":y"],
      (id) => campaignOf(battle(id)),
      (id) => id
    )
    expect(groups.map((group) => group.items)).toEqual([
      ["ome:26"],
      ["ime:7", "ime:38"],
      ["ome:15", "ome:21", "ome:39"],
      [":x"],
      [":y"],
    ])
    expect(new Set(groups.map((group) => group.key)).size).toBe(groups.length)
  })
})

describe("groupRowsByUpgradeCampaign", () => {
  it("groups a flat list the way Today groups the same upgrades", () => {
    const row = (battleId: string, resourceId: string) => ({
      battleId: battle(battleId),
      resourceId,
    })
    const groups = groupRowsByUpgradeCampaign(
      [
        row("she:33", "r1"),
        row("ime:12", "r2"),
        row("she:11", "r2"),
        row("i:19", "r3"),
        row("ime:23", "r4"),
      ],
      campaignOf
    )
    expect(
      groups.map((group) => group.items.map((item) => item.battleId))
    ).toEqual([["she:33", "she:11"], ["ime:12", "ime:23"], ["i:19"]])
  })
})

describe("locationNodeNumber", () => {
  it("drops the difficulty word", () => {
    expect(
      locationNodeNumber({ nodeLabel: "Elite 36", difficultyLabel: "Elite" })
    ).toBe("36")
    expect(locationNodeNumber({ nodeLabel: "12B" })).toBe("12B")
    expect(locationNodeNumber({ nodeLabel: "" })).toBeUndefined()
  })
})
