import { describe, expect, it } from "vitest"

import { testItem } from "./items-fixtures"
import type { ReclaimStack } from "./reclaim"
import {
  DEFAULT_RECLAIM_QUERY,
  filterReclaimStacks,
  groupReclaimStacks,
  readReclaimQuery,
  writeReclaimQuery,
} from "./reclaim-query"

const stack = (
  id: string,
  type: string,
  level: number,
  safe: number,
  item: Parameters<typeof testItem>[1] = {}
): ReclaimStack => ({
  item: testItem(id, { type, name: id, ...item }),
  level,
  spare: 3,
  safe,
  reserved: 0,
  reason: { kind: "covered", rarity: "Rare" },
  value: { gold: 0, salvage: 0, mythicSalvage: 0 },
})

const stacks = [
  stack("knife", "I_Crit", 1, 2),
  stack("sword", "I_Crit", 4, 0),
  stack("shield", "I_Block", 2, 1),
]

const ids = (patch: Partial<typeof DEFAULT_RECLAIM_QUERY>) =>
  filterReclaimStacks(
    stacks,
    { ...DEFAULT_RECLAIM_QUERY, ...patch },
    { nameOf: (item) => item.name, locale: "en" }
  ).map((s) => s.item.id)

describe("reclaim query", () => {
  it("keeps 'Safe only' on unless the URL turns it off", () => {
    expect(readReclaimQuery(new URLSearchParams())).toEqual(
      DEFAULT_RECLAIM_QUERY
    )
    const params = writeReclaimQuery(new URLSearchParams(), {
      safe: false,
      upgraded: true,
    })
    expect(params.toString()).toBe("safe=0&upgraded=1")
    expect(readReclaimQuery(params)).toEqual({
      ...DEFAULT_RECLAIM_QUERY,
      safe: false,
      upgraded: true,
    })
    const filtered = writeReclaimQuery(new URLSearchParams(), {
      rarity: ["Epic"],
      slot: ["I_Block", "I_Hat"],
      faction: ["Orks"],
      group: "rarity",
    })
    expect(readReclaimQuery(filtered)).toEqual({
      ...DEFAULT_RECLAIM_QUERY,
      rarity: ["Epic"],
      slot: ["I_Block"],
      faction: ["Orks"],
      group: "rarity",
    })
  })

  it("filters safe, upgraded and searched stacks", () => {
    expect(ids({})).toEqual(["knife", "shield"])
    expect(ids({ safe: false })).toEqual(["sword", "knife", "shield"])
    expect(ids({ safe: false, upgraded: true })).toEqual(["sword", "shield"])
    expect(ids({ q: "SHI" })).toEqual(["shield"])
  })

  it("lists higher levels first within a rarity, as the game does, then by name", () => {
    const all = [
      stack("blade", "I_Crit", 1, 1),
      stack("pistol", "I_Crit", 1, 1),
      stack("pistol", "I_Crit", 7, 1),
      stack("axe", "I_Crit", 1, 1, { rarity: "Epic" }),
      stack("shield", "I_Block", 9, 1),
    ]
    expect(
      filterReclaimStacks(all, DEFAULT_RECLAIM_QUERY, {
        nameOf: (item) => item.name,
        locale: "en",
      }).map((s) => `${s.item.id} ${s.level}`)
    ).toEqual(["axe 1", "pistol 7", "blade 1", "pistol 1", "shield 9"])
  })

  it("filters by rarity, slot and the factions that can wear the item", () => {
    const epic = stack("axe", "I_Crit", 1, 1, {
      rarity: "Epic",
      allowedFactions: ["Orks"],
    })
    const relic = stack("relic", "I_Crit", 1, 0, {
      rarity: "Mythic",
      isRelic: true,
      allowedUnits: ["ultraTitus"],
    })
    const all = [...stacks, epic, relic]
    const shown = (patch: Partial<typeof DEFAULT_RECLAIM_QUERY>) =>
      filterReclaimStacks(
        all,
        { ...DEFAULT_RECLAIM_QUERY, safe: false, ...patch },
        {
          nameOf: (item) => item.name,
          locale: "en",
          characters: new Map([
            ["ultraTitus", { faction: "Ultramarines", eligible: new Set() }],
          ]),
        }
      ).map((s) => s.item.id)
    expect(shown({ rarity: ["Epic"] })).toEqual(["axe"])
    expect(shown({ slot: ["I_Block"] })).toEqual(["shield"])
    expect(shown({ faction: ["Orks"] })).toEqual(["axe"])
    expect(shown({ faction: ["Ultramarines"] })).toEqual(["relic"])
  })

  it("groups stacks by slot or rarity (relics first), or not at all", () => {
    expect(
      groupReclaimStacks(stacks).map((g) => [g.key, g.stacks.length])
    ).toEqual([
      ["I_Crit", 2],
      ["I_Block", 1],
    ])
    const relic = stack("relic", "I_Crit", 1, 0, {
      rarity: "Mythic",
      isRelic: true,
    })
    const epic = stack("axe", "I_Crit", 1, 1, { rarity: "Epic" })
    expect(
      groupReclaimStacks([...stacks, epic, relic], "rarity").map((g) => g.key)
    ).toEqual(["relic", "Epic", "Rare"])
    expect(groupReclaimStacks(stacks, "none")).toEqual([{ key: "all", stacks }])
    expect(groupReclaimStacks([], "none")).toEqual([])
  })
})
