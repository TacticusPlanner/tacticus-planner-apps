import { describe, expect, it } from "vitest"

import {
  DEFAULT_LIBRARY_UPGRADES_QUERY,
  activeLibraryUpgradeFilterCount,
  filterLibraryUpgrades,
  groupLibraryUpgrades,
  listedLibraryUpgrade,
  readLibraryUpgradesQuery,
  writeLibraryUpgradesQuery,
} from "./library-upgrades"
import type { LibraryUpgrade, LibraryUpgradesQuery } from "./library-upgrades"

const upgrade = (
  id: string,
  patch: Partial<LibraryUpgrade> = {}
): LibraryUpgrade => ({
  id,
  label: id,
  rarity: "Common",
  stat: "Health",
  crafted: false,
  ...patch,
})

const upgrades = [
  upgrade("bolt"),
  upgrade("plate", { rarity: "Rare", stat: "Armour", crafted: true }),
  upgrade("sheet", { rarity: "Rare", stat: "Armour" }),
  upgrade("blade", { rarity: "Rare", stat: "Damage" }),
  upgrade("soon", { label: "Coming soon" }),
]
const nameOf = (u: LibraryUpgrade) => u.label
const query = (patch: Partial<LibraryUpgradesQuery> = {}) => ({
  ...DEFAULT_LIBRARY_UPGRADES_QUERY,
  ...patch,
})
const ids = (list: readonly LibraryUpgrade[]) => list.map((u) => u.id)

describe("library upgrades query", () => {
  it("reads and writes the URL, dropping unknown values and defaults", () => {
    const read = readLibraryUpgradesQuery(
      new URLSearchParams(
        "q=bo&rarity=Rare,Nope&stat=Armour&kind=crafted&group=stat&material=bolt"
      )
    )
    expect(read).toEqual({
      q: "bo",
      rarity: ["Rare"],
      stat: ["Armour"],
      kind: "crafted",
      group: "stat",
      material: "bolt",
    })
    expect(activeLibraryUpgradeFilterCount(read)).toBe(3)
    expect(
      writeLibraryUpgradesQuery(new URLSearchParams("q=bo&kind=crafted"), {
        q: "",
        kind: "all",
        group: "none",
      }).toString()
    ).toBe("group=none")
  })
})

describe("filterLibraryUpgrades", () => {
  it("leaves placeholders out and sorts by rarity, stat, kind, then name", () => {
    expect(ids(filterLibraryUpgrades(upgrades, query(), nameOf, "en"))).toEqual(
      ["blade", "sheet", "plate", "bolt"]
    )
  })

  it("narrows by search, rarity, stat and kind", () => {
    expect(
      ids(filterLibraryUpgrades(upgrades, query({ q: "SHE" }), nameOf, "en"))
    ).toEqual(["sheet"])
    expect(
      ids(
        filterLibraryUpgrades(
          upgrades,
          query({ rarity: ["Rare"], stat: ["Armour"], kind: "basic" }),
          nameOf,
          "en"
        )
      )
    ).toEqual(["sheet"])
  })
})

describe("groupLibraryUpgrades", () => {
  const sorted = filterLibraryUpgrades(upgrades, query(), nameOf, "en")

  it("groups by rarity, highest first, or by stat in the game's order", () => {
    expect(
      groupLibraryUpgrades(sorted, "rarity").map((g) => [
        g.key,
        ids(g.upgrades),
      ])
    ).toEqual([
      ["Rare", ["blade", "sheet", "plate"]],
      ["Common", ["bolt"]],
    ])
    expect(
      groupLibraryUpgrades(sorted, "stat").map((g) => [g.key, ids(g.upgrades)])
    ).toEqual([
      ["Health", ["bolt"]],
      ["Damage", ["blade"]],
      ["Armour", ["sheet", "plate"]],
    ])
  })

  it("keeps one group for None and none for an empty list", () => {
    expect(groupLibraryUpgrades(sorted, "none")).toHaveLength(1)
    expect(groupLibraryUpgrades([], "none")).toEqual([])
  })
})

describe("listedLibraryUpgrade", () => {
  const byId = new Map(upgrades.map((u) => [u.id, u]))

  it("finds a listed material and nothing for a placeholder, an unknown id or none", () => {
    expect(listedLibraryUpgrade(byId, "plate")?.id).toBe("plate")
    expect(listedLibraryUpgrade(byId, "soon")).toBeUndefined()
    expect(listedLibraryUpgrade(byId, "missing")).toBeUndefined()
    expect(listedLibraryUpgrade(byId, "")).toBeUndefined()
  })
})
