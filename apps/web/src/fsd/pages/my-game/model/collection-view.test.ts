import { describe, expect, it } from "vitest"
import type { Alliance, Rarity, UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import legendaryEventCharacters from "@/test/fixtures/legendary-event-characters.json"

import { defaultCollectionQuery } from "./collection-query"
import type { CollectionQuery } from "./collection-query"
import { ascensionLadder } from "./collection-quick-filters"

import { buildCollectionView, toFactionRelease } from "./collection-view"
import type {
  CollectionCatalog,
  CollectionRoster,
  CollectionLabels,
} from "./collection-view"
import { compareCodeUnits } from "@/shared/lib"

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]
type PlayerMow = PlayerDataChunkDto<"mows">[number]

// Real catalog characters (id, faction, alliance). The fixture carries no initial rarity, so every
// character starts Epic here except the few the tests pin explicitly.
const initialRarity: Record<string, Rarity> = { ultraCalgar: "Legendary" }
// A few real summoners; every other character has none.
const summons: Record<string, "optional" | "conditional" | "forced"> = {
  blackPossession: "forced",
  adeptCelestine: "forced",
  necroSpyder: "optional",
  admecMarshall: "conditional",
}
// A few real ability tags; every other character has no tagged ability.
const ability = (
  kind: "active" | "passive" | "primary" | "secondary",
  roles: string[],
  target: string,
  attack: string | null = null
) => ({ id: `${kind}Ability`, kind, roles, target, attack })
const abilities: Record<string, ReturnType<typeof ability>[]> = {
  ultraTitus: [
    ability("active", ["damage"], "single", "melee"),
    ability("passive", ["support"], "none"),
  ],
  ultraCalgar: [
    ability("active", ["damage"], "aoe", "ranged"),
    ability("passive", ["support"], "aoe"),
  ],
}
const characters = legendaryEventCharacters.map((character) => ({
  ...character,
  id: character.id as UnitId,
  alliance: character.alliance as Alliance,
  initialRarity: initialRarity[character.id] ?? "Epic",
  // Not in the fixture; the combat-filter tests build their own characters.
  rangeDistance: (character.rangedHits ?? 0) > 0 ? 2 : null,
  movement: 3,
  shardLocations: [],
  equipmentSlots: ["I_Crit", "I_Block", "I_Defensive"],
  summons: summons[character.id] ?? "none",
  abilities: abilities[character.id] ?? [],
})) as unknown as CollectionCatalog["characters"]
const mows = [
  {
    id: "ultraDreadnought" as UnitId,
    faction: "Ultramarines",
    alliance: "Imperial",
    summons: "optional",
    abilities: [
      ability("primary", ["utility"], "single"),
      ability("secondary", ["damage", "utility"], "aoe"),
    ],
  },
  {
    id: "blackForgefiend" as UnitId,
    faction: "BlackLegion",
    alliance: "Chaos",
    summons: "none",
    abilities: [],
  },
] as CollectionCatalog["mows"]

const catalog: CollectionCatalog = {
  characters,
  mows,
  unlockShardCosts: [
    { rarity: "Epic", shards: 250 },
    { rarity: "Legendary", shards: 400 },
  ],
  equipmentRarity: new Map([
    ["I_Crit_L001", { rarity: "Legendary", isRelic: false }],
  ]),
}

const names: Record<string, string> = {
  ultraTitus: "Titus",
  ultraCalgar: "Marneus Calgar",
  ultraDreadnought: "Galatian",
  blackForgefiend: "Forgefiend",
}
const labels: CollectionLabels = {
  unitName: (_kind, id) => names[id] ?? id,
  factionName: (id) => id,
  locale: "en",
}

function character(
  unitId: string,
  overrides: Partial<PlayerCharacter> = {}
): PlayerCharacter {
  return {
    unitId: unitId as UnitId,
    progressionIndex: "Epic:RedOneStar",
    rank: "Silver1",
    xp: 0,
    xpLevel: 30,
    shards: 0,
    mythicShards: 0,
    abilities: [],
    appliedUpgradeSlots: [],
    equippedItems: [],
    ...overrides,
  }
}

function signedIn(
  roster: Partial<Extract<CollectionRoster, { state: "signedIn" }>>
): CollectionRoster {
  return {
    state: "signedIn",
    characters: undefined,
    mows: undefined,
    shards: undefined,
    ...roster,
  }
}

function findUnit(view: ReturnType<typeof buildCollectionView>, id: string) {
  return view.groups
    .flatMap((group) => group.units)
    .find((unit) => unit.unitId === id)
}

describe("buildCollectionView", () => {
  it("maps an owned character to the tile's progression data (the spec's Titus)", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", {
            progressionIndex: "Legendary:RedFourStars",
            rank: "Gold1",
            xpLevel: 45,
            shards: 120,
            mythicShards: 4,
            abilities: [
              { abilityId: "TitusActive", level: 40 },
              { abilityId: "TitusPassive", level: 38 },
            ] as PlayerCharacter["abilities"],
            equippedItems: [
              { slotId: "I_Crit", equipmentId: "I_Crit_L001", level: 10 },
              { slotId: "I_Block", equipmentId: "I_Block_L001", level: 9 },
              {
                slotId: "I_Defensive",
                equipmentId: "I_Defensive_L001",
                level: 8,
              },
            ] as PlayerCharacter["equippedItems"],
          }),
        ],
        mows: [],
        shards: [],
      }),
      labels
    )

    expect(findUnit(view, "ultraTitus")).toEqual({
      kind: "character",
      unitId: "ultraTitus",
      name: "Titus",
      data: {
        state: "owned",
        progression: "Legendary:RedFourStars",
        rank: "Gold1",
        xpLevel: 45,
        abilityLevels: [40, 38],
        equipment: [
          {
            equipmentId: "I_Crit_L001",
            rarity: "Legendary",
            isRelic: false,
            level: 10,
          },
          { equipmentId: "I_Block_L001", rarity: undefined, level: 9 },
          { equipmentId: "I_Defensive_L001", rarity: undefined, level: 8 },
        ],
        shards: 120,
        mythicShards: 4,
      },
    })
  })

  it("gives an unowned character its shards toward the unlock cost of its initial rarity (Calgar 75/400)", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [],
        mows: [],
        shards: [
          { unitId: "ultraCalgar" as UnitId, amount: 75, mythicAmount: 0 },
        ],
      }),
      labels
    )

    expect(findUnit(view, "ultraCalgar")?.data).toEqual({
      state: "unowned",
      rarity: "Legendary",
      unlockShards: 400,
      shards: 75,
      mythicShards: 0,
    })
    // Synced inventory without an entry for a unit means none of its shards.
    expect(findUnit(view, "ultraTitus")?.data).toMatchObject({
      shards: 0,
      unlockShards: 250,
    })
  })

  it("gives an unowned Machine of War no rarity and no unlock target", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [],
        mows: [],
        shards: [
          { unitId: "ultraDreadnought" as UnitId, amount: 30, mythicAmount: 2 },
        ],
      }),
      labels
    )

    expect(findUnit(view, "ultraDreadnought")?.data).toEqual({
      state: "unowned",
      rarity: undefined,
      unlockShards: undefined,
      shards: 30,
      mythicShards: 2,
    })
  })

  it("puts characters and Machines of War of one faction in one group, owned first", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraCalgar", {
            progressionIndex: "Epic:RedOneStar",
            rank: "Gold1",
          }),
          character("ultraTitus", {
            progressionIndex: "Legendary:RedFourStars",
            rank: "Silver1",
          }),
        ],
        mows: [],
        shards: [],
      }),
      labels
    )

    const ultramarines = view.groups.find(
      (group) => group.factionId === "Ultramarines"
    )!
    const ids = ultramarines.units.map((unit) => unit.unitId)
    // Titus outranks Calgar on progression even though Calgar's rank is higher.
    expect(ids.slice(0, 2)).toEqual(["ultraTitus", "ultraCalgar"])
    expect(ids).toContain("ultraDreadnought")
    expect(
      ultramarines.units.slice(2).every((unit) => unit.data.state === "unowned")
    ).toBe(true)
    // Each unit appears exactly once.
    const all = view.groups.flatMap((group) =>
      group.units.map((unit) => unit.unitId)
    )
    expect(new Set(all).size).toBe(all.length)
  })

  it("orders unowned units nearest to unlock first, then units without a target", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [character("ultraTitus")],
        mows: [],
        shards: [
          // Calgar (Legendary, 400): 19%; Tigurius (Epic, 250): 80%; Galatian has no target.
          { unitId: "ultraCalgar" as UnitId, amount: 75, mythicAmount: 0 },
          { unitId: "ultraTigurius" as UnitId, amount: 200, mythicAmount: 0 },
          { unitId: "ultraDreadnought" as UnitId, amount: 90, mythicAmount: 0 },
        ],
      }),
      labels
    )

    const ids = view.groups
      .find((group) => group.factionId === "Ultramarines")!
      .units.map((unit) => unit.unitId)
    expect(ids[0]).toBe("ultraTitus")
    expect(ids.indexOf("ultraTigurius" as UnitId)).toBeLessThan(
      ids.indexOf("ultraCalgar" as UnitId)
    )
    expect(ids.at(-1)).toBe("ultraDreadnought")
  })

  it("counts owned units per faction for the card header", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [character("ultraTitus"), character("ultraCalgar")],
        mows: [],
        shards: [],
      }),
      labels
    )

    const ultramarines = view.groups.find(
      (group) => group.factionId === "Ultramarines"
    )!
    expect(ultramarines.owned).toBe(2)
    expect(view.groups.reduce((sum, group) => sum + group.owned, 0)).toBe(
      view.owned
    )
  })

  it("derives the owned summary from the groups", () => {
    const owned = characters.slice(0, 84).map((c) => character(c.id))
    const view = buildCollectionView(
      catalog,
      signedIn({ characters: owned, mows: [], shards: [] }),
      labels
    )

    expect(view.owned).toBe(84)
    expect(view.total).toBe(characters.length + mows.length)
    expect(view.total).toBe(120)
    expect(view.rosterState).toBe("available")
  })

  it("without release dates, orders faction groups Imperial, then Chaos, then Xenos, by name within an alliance", () => {
    const view = buildCollectionView(catalog, { state: "anonymous" }, labels)
    const alliances = view.groups.map((group) => group.alliance)
    const firstChaos = alliances.indexOf("Chaos")
    const firstXenos = alliances.indexOf("Xenos")

    expect(alliances.lastIndexOf("Imperial")).toBeLessThan(firstChaos)
    expect(alliances.lastIndexOf("Chaos")).toBeLessThan(firstXenos)
    const imperial = view.groups
      .filter((group) => group.alliance === "Imperial")
      .map((group) => group.factionName)
    expect(imperial).toEqual(
      imperial.toSorted((a, b) => a.localeCompare(b, "en"))
    )
  })

  it.each([
    ["characters", { characters: [character("ultraTitus")], mows: undefined }],
    ["Machines of War", { characters: undefined, mows: [] }],
  ])(
    "treats the roster as not synced while only the %s chunk has synced",
    (_label, chunks) => {
      const view = buildCollectionView(
        catalog,
        signedIn({ ...chunks, shards: [] }),
        labels
      )

      // Counting a lone chunk would show every unit of the other kind as unowned.
      expect(view.rosterState).toBe("notSynced")
      expect(view.owned).toBe(0)
      expect(findUnit(view, "ultraTitus")?.data).toMatchObject({
        state: "unowned",
        shards: undefined,
      })
    }
  )

  it("shows no shard counts while the shard inventory has not synced", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({ characters: [], mows: [], shards: undefined }),
      labels
    )

    expect(findUnit(view, "ultraCalgar")?.data).toMatchObject({
      state: "unowned",
      shards: undefined,
      mythicShards: undefined,
    })
  })

  it.each<[string, CollectionRoster, string]>([
    ["anonymous", { state: "anonymous" }, "anonymous"],
    ["not synced", signedIn({}), "notSynced"],
    ["unreadable", { state: "error" }, "error"],
  ])(
    "lists every unit unowned and countless when the roster is %s",
    (_label, roster, state) => {
      const view = buildCollectionView(catalog, roster, labels)

      expect(view.rosterState).toBe(state)
      expect(view.owned).toBe(0)
      expect(view.total).toBe(120)
      const units = view.groups.flatMap((group) => group.units)
      expect(units.every((unit) => unit.data.state === "unowned")).toBe(true)
      expect(
        units.every(
          (unit) =>
            unit.data.state === "unowned" && unit.data.shards === undefined
        )
      ).toBe(true)
    }
  )

  it("keeps a mythic Machine of War's ability levels primary then secondary", () => {
    const mow = {
      unitId: "blackForgefiend" as UnitId,
      progressionIndex: "Mythic:OneBlueStar",
      xp: 0,
      xpLevel: 1,
      shards: 3,
      mythicShards: 1,
      abilities: [
        { abilityId: "primary", level: 30 },
        { abilityId: "secondary", level: 25 },
      ],
      appliedUpgradeSlots: [],
    } as unknown as PlayerMow
    const view = buildCollectionView(
      catalog,
      signedIn({ characters: [], mows: [mow], shards: [] }),
      labels
    )

    expect(findUnit(view, "blackForgefiend")?.data).toEqual({
      state: "owned",
      progression: "Mythic:OneBlueStar",
      abilityLevels: [30, 25],
      shards: 3,
      mythicShards: 1,
    })
  })
})

const tiers = (view: ReturnType<typeof buildCollectionView>) =>
  view.tiers.map((section) => ({
    id: section.id,
    units: section.units.map((entry) => entry.unit.unitId),
  }))

const factionsInOrder = (view: ReturnType<typeof buildCollectionView>) =>
  view.groups.map((group) => group.factionId)
const ordered = (
  factionOrder: CollectionQuery["factionOrder"]
): CollectionQuery => ({ ...defaultCollectionQuery, factionOrder })

describe("buildCollectionView faction order", () => {
  // The factions dataset's unlock dates (the game's order), as the API serves them.
  const factionRelease = toFactionRelease([
    { id: "Ultramarines", unlockDateUtc: "2022-08-14T00:00:00Z" },
    { id: "Necrons", unlockDateUtc: "2022-10-03T00:00:00Z" },
    { id: "Sisterhood", unlockDateUtc: "2022-11-23T00:00:00Z" },
    { id: "AstraMilitarum", unlockDateUtc: "2023-01-13T00:00:00Z" },
    { id: "BlackLegion", unlockDateUtc: "2023-03-05T00:00:00Z" },
    { id: "DeathGuard", unlockDateUtc: "2023-04-25T00:00:00Z" },
    { id: "Tyranids", unlockDateUtc: "2023-06-15T00:00:00Z" },
    { id: "Orks", unlockDateUtc: "2023-08-04T00:00:00Z" },
    { id: "BlackTemplars", unlockDateUtc: "2023-09-24T00:00:00Z" },
    { id: "Aeldari", unlockDateUtc: "2023-11-14T00:00:00Z" },
    { id: "Tau", unlockDateUtc: "2024-01-04T00:00:00Z" },
    { id: "SpaceWolves", unlockDateUtc: "2024-02-24T00:00:00Z" },
    { id: "ThousandSons", unlockDateUtc: "2024-04-15T00:00:00Z" },
    { id: "DarkAngels", unlockDateUtc: "2024-06-04T00:00:00Z" },
    { id: "AdeptusMechanicus", unlockDateUtc: "2024-07-25T00:00:00Z" },
    { id: "WorldEaters", unlockDateUtc: "2024-09-14T00:00:00Z" },
    { id: "BloodAngels", unlockDateUtc: "2024-11-04T00:00:00Z" },
    { id: "Genestealers", unlockDateUtc: "2024-12-25T00:00:00Z" },
    { id: "Custodes", unlockDateUtc: "2025-05-22T00:00:00Z" },
    { id: "EmperorsChildren", unlockDateUtc: "2025-07-31T00:00:00Z" },
    { id: "LeaguesOfVotann", unlockDateUtc: "2026-02-05T00:00:00Z" },
    { id: "AdeptusAstartes", unlockDateUtc: "2026-05-21T00:00:00Z" },
    { id: "TheLostAndTheDamned", unlockDateUtc: "2026-11-03T00:00:00Z" },
  ])
  // Two Necrons and one Black Legion character owned; Black Legion has the most power.
  const roster = signedIn({
    characters: [
      character("necroChronomancer"),
      character("necroDestroyer"),
      character("blackAbaddon"),
    ],
    mows: [],
    shards: [],
  })
  const powers: Record<string, number> = {
    necroChronomancer: 1000,
    necroDestroyer: 1500,
    blackAbaddon: 4000,
  }
  const power = {
    character: (record: PlayerCharacter) => powers[record.unitId] ?? null,
    mow: () => null,
  }

  it("defaults to release date", () => {
    expect(defaultCollectionQuery.factionOrder).toBe("release")
  })

  it("orders by release date, the game's order, by default", () => {
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      defaultCollectionQuery,
      { factionRelease }
    )
    expect(factionsInOrder(view)).toEqual([
      "Ultramarines",
      "Necrons",
      "Sisterhood",
      "AstraMilitarum",
      "BlackLegion",
      "DeathGuard",
      "Tyranids",
      "Orks",
      "BlackTemplars",
      "Aeldari",
      "Tau",
      "SpaceWolves",
      "ThousandSons",
      "DarkAngels",
      "AdeptusMechanicus",
      "WorldEaters",
      "BloodAngels",
      "Genestealers",
      "Custodes",
      "EmperorsChildren",
      "LeaguesOfVotann",
      "AdeptusAstartes",
      "TheLostAndTheDamned",
    ])
  })

  it("puts a faction without a release date after the known ones", () => {
    const partial = new Map(factionRelease)
    partial.delete("Ultramarines")
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      ordered("release"),
      { factionRelease: partial }
    )
    expect(factionsInOrder(view).at(0)).toBe("Necrons")
    expect(factionsInOrder(view).at(-1)).toBe("Ultramarines")
  })

  it("orders by units unlocked, most first, then by release date", () => {
    const view = buildCollectionView(
      catalog,
      roster,
      labels,
      ordered("unlocked"),
      { factionRelease }
    )
    expect(factionsInOrder(view).slice(0, 4)).toEqual([
      "Necrons",
      "BlackLegion",
      "Ultramarines",
      "Sisterhood",
    ])
    expect(view.groups[0]).toMatchObject({ owned: 2 })
  })

  it("orders by faction power, the sum of its units' power, highest first", () => {
    const view = buildCollectionView(
      catalog,
      roster,
      labels,
      ordered("power"),
      { factionRelease, power }
    )
    expect(factionsInOrder(view).slice(0, 4)).toEqual([
      "BlackLegion",
      "Necrons",
      "Ultramarines",
      "Sisterhood",
    ])
  })

  it("falls back to release date when nothing is owned", () => {
    for (const factionOrder of ["unlocked", "power"] as const) {
      const view = buildCollectionView(
        catalog,
        { state: "anonymous" },
        labels,
        ordered(factionOrder),
        { factionRelease, power }
      )
      expect(factionsInOrder(view).slice(0, 3)).toEqual([
        "Ultramarines",
        "Necrons",
        "Sisterhood",
      ])
    }
  })

  it("skips an unlock date that does not parse", () => {
    expect(
      toFactionRelease([
        { id: "Ultramarines", unlockDateUtc: "2022-08-14T00:00:00Z" },
        { id: "Broken", unlockDateUtc: "not a date" },
      ])
    ).toEqual(new Map([["Ultramarines", Date.parse("2022-08-14T00:00:00Z")]]))
  })
})

describe("buildCollectionView with a query", () => {
  const query = (overrides: Partial<CollectionQuery>): CollectionQuery => ({
    ...defaultCollectionQuery,
    ...overrides,
  })
  const mowRecord = (
    unitId: string,
    overrides: Partial<PlayerMow> = {}
  ): PlayerMow =>
    ({
      unitId: unitId as UnitId,
      progressionIndex: "Epic:RedOneStar",
      xp: 0,
      xpLevel: 1,
      shards: 0,
      mythicShards: 0,
      abilities: [],
      appliedUpgradeSlots: [],
      ...overrides,
    }) as unknown as PlayerMow
  const abilities = (active: number, passive: number) =>
    [
      { abilityId: "active", level: active },
      { abilityId: "passive", level: passive },
    ] as PlayerCharacter["abilities"]
  const ids = (view: ReturnType<typeof buildCollectionView>) =>
    view.groups.flatMap((group) => group.units).map((unit) => unit.unitId)
  const ultramarines = (view: ReturnType<typeof buildCollectionView>) =>
    view.groups
      .find((group) => group.factionId === "Ultramarines")
      ?.units.map((unit) => unit.unitId)

  it("sorts by rank with Machines of War after the characters (the spec's Ultramarines)", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", { rank: "Gold1" }),
          character("ultraCalgar", { rank: "Diamond1" }),
        ],
        mows: [mowRecord("ultraDreadnought")],
        shards: [],
      }),
      labels,
      query({ sort: "rank" })
    )

    expect(ultramarines(view)?.slice(0, 3)).toEqual([
      "ultraCalgar",
      "ultraTitus",
      "ultraDreadnought",
    ])
  })

  it("lists every unit across factions by the sort for the ungrouped view", () => {
    const unowned = characters.find(
      (unit) =>
        unit.faction === "Ultramarines" &&
        unit.id !== "ultraTitus" &&
        unit.id !== "ultraCalgar"
    )!.id
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", { rank: "Gold1" }),
          character("ultraCalgar", { rank: "Diamond1" }),
          character("blackHaarken", { rank: "Gold3" }),
        ],
        mows: [],
        shards: [{ unitId: unowned, amount: 200, mythicAmount: 0 }],
      }),
      labels,
      query({ sort: "rank", group: "none" })
    )

    // Owned by rank across factions, then the unowned unit nearest to unlock.
    expect(view.units.slice(0, 4).map((entry) => entry.unit.unitId)).toEqual([
      "ultraCalgar",
      "blackHaarken",
      "ultraTitus",
      unowned,
    ])
    expect(view.units[1]).toMatchObject({
      factionId: "BlackLegion",
      factionName: "BlackLegion",
    })
    // The same units as the groups, and the counts do not change.
    expect(view.units).toHaveLength(view.total)
    expect(new Set(view.units.map((entry) => entry.unit.unitId))).toEqual(
      new Set(view.groups.flatMap((group) => group.units.map((u) => u.unitId)))
    )
  })

  it("orders the ungrouped list nearest to unlock first without a roster", () => {
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      query({ group: "none" })
    )

    expect(view.units).toHaveLength(view.total)
    expect(
      view.units.every((entry) => entry.unit.data.state === "unowned")
    ).toBe(true)
    // No shard data: every unit ties on progress, so the order is by name.
    const names = view.units.map((entry) => entry.unit.name)
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, "en")))
  })

  it("sorts by ability sum, breaking ties by progression", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", {
            abilities: abilities(40, 38),
            progressionIndex: "Legendary:RedFourStars",
          }),
          character("ultraCalgar", { abilities: abilities(50, 20) }),
          character("ultraTigurius", {
            abilities: abilities(45, 33),
            progressionIndex: "Epic:RedThreeStars",
          }),
        ],
        mows: [],
        shards: [],
      }),
      labels,
      query({ sort: "abilities" })
    )

    expect(ultramarines(view)?.slice(0, 3)).toEqual([
      "ultraTitus",
      "ultraTigurius",
      "ultraCalgar",
    ])
  })

  it("sorts by shards with units past one blue star first, by mythic shards", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", {
            progressionIndex: "Legendary:RedFiveStars",
            shards: 480,
          }),
          character("ultraCalgar", {
            progressionIndex: "Legendary:OneBlueStar",
            shards: 300,
            mythicShards: 12,
          }),
          character("ultraTigurius", {
            progressionIndex: "Mythic:TwoBlueStars",
            mythicShards: 40,
          }),
        ],
        mows: [],
        shards: [],
      }),
      labels,
      query({ sort: "shards" })
    )

    expect(ultramarines(view)?.slice(0, 3)).toEqual([
      "ultraTigurius",
      "ultraCalgar",
      "ultraTitus",
    ])
  })

  it("sorts by power with the Machine of War among the characters and unknown power last", () => {
    const powers: Record<string, number | null> = {
      ultraTitus: 1200,
      ultraCalgar: 3400,
      ultraTigurius: null,
      ultraDreadnought: 2000,
    }
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus"),
          character("ultraCalgar"),
          character("ultraTigurius"),
        ],
        mows: [mowRecord("ultraDreadnought")],
        shards: [],
      }),
      labels,
      query({ sort: "power" }),
      {
        power: {
          character: (record) => powers[record.unitId] ?? null,
          mow: (record) => powers[record.unitId] ?? null,
        },
      }
    )

    expect(ultramarines(view)?.slice(0, 4)).toEqual([
      "ultraCalgar",
      "ultraDreadnought",
      "ultraTitus",
      "ultraTigurius",
    ])
  })

  it.each(["rarity", "rank", "abilities", "shards", "power"] as const)(
    "keeps owned first and unowned nearest to unlock under sort %s",
    (sort) => {
      const view = buildCollectionView(
        catalog,
        signedIn({
          characters: [character("ultraTitus")],
          mows: [],
          shards: [
            { unitId: "ultraCalgar" as UnitId, amount: 75, mythicAmount: 0 },
            {
              unitId: "ultraTigurius" as UnitId,
              amount: 200,
              mythicAmount: 0,
            },
          ],
        }),
        labels,
        query({ sort })
      )

      // Tigurius holds 200 of 250 (Epic), Calgar 75 of 400 (Legendary).
      expect(ultramarines(view)?.slice(0, 3)).toEqual([
        "ultraTitus",
        "ultraTigurius",
        "ultraCalgar",
      ])
    }
  )

  it("searches localized and catalog names ignoring case and diacritics", () => {
    const withTitusName = {
      ...catalog,
      characters: catalog.characters.map((unit) =>
        unit.id === "ultraTitus" ? { ...unit, name: "Titus" } : unit
      ),
    }
    const localized: CollectionLabels = {
      ...labels,
      unitName: (_kind, id) =>
        id === "ultraCalgar"
          ? "Marneus Calgár"
          : id === "ultraTitus"
            ? "Leutnant"
            : id,
    }

    expect(
      ids(
        buildCollectionView(
          withTitusName,
          { state: "anonymous" },
          localized,
          query({ search: "  CALGAR " })
        )
      )
    ).toEqual(["ultraCalgar"])
    expect(
      ids(
        buildCollectionView(
          withTitusName,
          { state: "anonymous" },
          localized,
          query({ search: "titus" })
        )
      )
    ).toEqual(["ultraTitus"])
  })

  it("combines filters: Imperial, Legendary and Machines of War lists only owned Legendary Imperial Machines of War", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", {
            progressionIndex: "Legendary:RedFourStars",
          }),
        ],
        mows: [
          mowRecord("ultraDreadnought", {
            progressionIndex: "Legendary:RedThreeStars",
          }),
          mowRecord("blackForgefiend", {
            progressionIndex: "Legendary:RedThreeStars",
          }),
        ],
        shards: [],
      }),
      labels,
      query({ alliance: "Imperial", rarities: ["Legendary"], kind: "mow" })
    )

    expect(ids(view)).toEqual(["ultraDreadnought"])
    expect(view).toMatchObject({ owned: 1, total: 1, filtered: true })
  })

  it("lists characters and Machines of War by what they can summon", () => {
    const [forced, conditional, optional, none] = (
      ["forced", "conditional", "optional", "none"] as const
    ).map((summons) =>
      ids(
        buildCollectionView(
          catalog,
          { state: "anonymous" },
          labels,
          query({ summons })
        )
      ).toSorted(compareCodeUnits)
    )

    expect(forced).toEqual(["adeptCelestine", "blackPossession"])
    expect(conditional).toEqual(["admecMarshall"])
    expect(optional).toEqual(["necroSpyder", "ultraDreadnought"])
    expect(none).toContain("blackForgefiend")
    expect(none).not.toContain("blackPossession")
  })

  it("lists units with one ability carrying every picked ability tag", () => {
    const [aoeDamage, damage, noTargetDamage, melee] = (
      [
        { abilityRole: "damage", abilityTarget: "aoe" },
        { abilityRole: "damage" },
        { abilityRole: "damage", abilityTarget: "none" },
        { abilityAttack: "melee" },
      ] as const
    ).map((patch) =>
      ids(
        buildCollectionView(
          catalog,
          { state: "anonymous" },
          labels,
          query(patch)
        )
      ).toSorted(compareCodeUnits)
    )

    expect(aoeDamage).toEqual(["ultraCalgar", "ultraDreadnought"])
    expect(damage).toEqual(["ultraCalgar", "ultraDreadnought", "ultraTitus"])
    // Titus's single-target ability deals damage, but his no-target one does not.
    expect(noTargetDamage).toEqual([])
    expect(melee).toEqual(["ultraTitus"])
  })

  it("matches an unowned character's starting rarity and never an unowned Machine of War", () => {
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      query({ rarities: ["Legendary"] })
    )

    expect(ids(view)).toEqual(["ultraCalgar"])
  })

  it("rank range lists only owned characters inside it", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", { rank: "Gold1" }),
          character("ultraCalgar", { rank: "Diamond3" }),
          character("ultraTigurius", { rank: "Silver3" }),
        ],
        mows: [mowRecord("ultraDreadnought")],
        shards: [],
      }),
      labels,
      query({ rankMin: "Gold1", rankMax: "Diamond3" })
    )

    expect(ids(view)).toEqual(["ultraCalgar", "ultraTitus"])
  })

  it("reads a rank range set backwards as the ranks between its ends", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({
        characters: [
          character("ultraTitus", { rank: "Gold1" }),
          character("ultraCalgar", { rank: "Diamond3" }),
          character("ultraTigurius", { rank: "Silver3" }),
        ],
        mows: [mowRecord("ultraDreadnought")],
        shards: [],
      }),
      labels,
      query({ rankMin: "Diamond3", rankMax: "Gold1" })
    )

    expect(ids(view)).toEqual(["ultraCalgar", "ultraTitus"])
  })

  it("ability level ranges list only owned units, characters and Machines of War, inside them", () => {
    const roster = signedIn({
      characters: [
        character("ultraTitus", { abilities: abilities(35, 50) }),
        character("ultraCalgar", { abilities: abilities(1, 20) }),
        character("ultraTigurius", { abilities: abilities(36, 50) }),
      ],
      mows: [mowRecord("ultraDreadnought", { abilities: abilities(30, 45) })],
      shards: [],
    })

    // The first ability (active / primary) from 1 to 35: Tigurius at 36 is out, unowned units too.
    const first = buildCollectionView(
      catalog,
      roster,
      labels,
      query({ ability1Min: 1, ability1Max: 35 })
    )
    expect(new Set(ids(first))).toEqual(
      new Set(["ultraCalgar", "ultraDreadnought", "ultraTitus"])
    )

    // Both ranges together, the second (passive / secondary) from 45 up.
    const both = buildCollectionView(
      catalog,
      roster,
      labels,
      query({ ability1Max: 35, ability2Min: 45 })
    )
    expect(new Set(ids(both))).toEqual(
      new Set(["ultraDreadnought", "ultraTitus"])
    )
  })

  it("hides factions without a match and counts only matching units", () => {
    const view = buildCollectionView(
      catalog,
      signedIn({ characters: [character("ultraTitus")], mows: [], shards: [] }),
      labels,
      query({ factions: ["Ultramarines"] })
    )

    expect(view.groups.map((group) => group.factionId)).toEqual([
      "Ultramarines",
    ])
    expect(view.groups[0]).toMatchObject({ owned: 1 })
    expect(view).toMatchObject({ owned: 1, total: 7, filtered: true })
  })

  it("lists nothing when no unit matches", () => {
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      query({ search: "no such unit" })
    )

    expect(view).toMatchObject({
      groups: [],
      owned: 0,
      total: 0,
      filtered: true,
    })
  })

  it("hides unowned units but keeps them in the counts", () => {
    const roster = signedIn({
      characters: [character("ultraTitus")],
      mows: [],
      shards: [],
    })

    // Hide unowned lists only owned units but keeps every unit in the counts, and is no filter.
    const hidden = buildCollectionView(
      catalog,
      roster,
      labels,
      query({ hideUnowned: true })
    )
    expect(hidden.units.map((entry) => entry.unit.unitId)).toEqual([
      "ultraTitus",
    ])
    expect(hidden.groups.map((group) => group.factionId)).toEqual([
      "Ultramarines",
    ])
    expect(hidden.total).toBe(120)
    expect(hidden.owned).toBe(1)
    expect(hidden.filtered).toBe(false)
    expect(hidden.groups[0]!.total).toBeGreaterThan(
      hidden.groups[0]!.units.length
    )
  })

  it("ignores rank range, Hide unowned and quick filters without a roster", () => {
    const view = buildCollectionView(
      catalog,
      { state: "anonymous" },
      labels,
      query({
        alliance: "Imperial",
        quick: "canAscend",
        rankMin: "Gold1",
        ability1Min: 10,
        hideUnowned: true,
      })
    )

    expect(view.total).toBeGreaterThan(0)
    expect(view.groups.every((group) => group.alliance === "Imperial")).toBe(
      true
    )
    expect(view.query).toMatchObject({
      alliance: "Imperial",
      quick: null,
      rankMin: null,
      ability1Min: null,
      hideUnowned: false,
    })
  })

  describe("Goals filter", () => {
    const roster = signedIn({
      characters: [
        character("ultraTitus"),
        character("ultraTigurius", { rank: "Gold1" }),
      ],
      mows: [],
      shards: [],
    })
    const listed = (
      overrides: Partial<CollectionQuery>,
      goalUnitIds?: ReadonlySet<string>
    ) =>
      buildCollectionView(
        catalog,
        roster,
        labels,
        query({ goals: "with", ...overrides }),
        { goalUnitIds }
      )
    const withGoals = new Set([
      "ultraTigurius",
      "blackAbaddon",
      "ultraDreadnought",
    ])

    it("lists only units with goals, owned or not, characters and Machines of War", () => {
      const view = listed({}, withGoals)
      expect(ids(view).toSorted((a, b) => a.localeCompare(b))).toEqual([
        "blackAbaddon",
        "ultraDreadnought",
        "ultraTigurius",
      ])
      expect(view).toMatchObject({ total: 3, owned: 1, filtered: true })
    })

    it("combines with a quick filter, the other filters and Owned only", () => {
      expect(ids(listed({ quick: "needToAscend" }, withGoals))).toEqual([
        "ultraTigurius",
      ])
      expect(ids(listed({ kind: "mow" }, withGoals))).toEqual([
        "ultraDreadnought",
      ])
      expect(ids(listed({ hideUnowned: true }, withGoals))).toEqual([
        "ultraTigurius",
      ])
    })

    it("lists only units without goals, owned or not", () => {
      const all = ids(listed({ goals: null }, withGoals))
      const without = ids(listed({ goals: "without" }, withGoals))
      expect(without).toEqual(all.filter((id) => !withGoals.has(id)))
      expect(without).toContain("ultraTitus")
      expect(without).toContain("ultraCalgar")
      expect(
        ids(listed({ goals: "without", hideUnowned: true }, withGoals))
      ).toEqual(["ultraTitus"])
    })

    it("lists no unit with goals, and every unit without, for a player with none", () => {
      const every = listed({ goals: null }).total
      expect(listed({}, new Set()).total).toBe(0)
      expect(listed({ goals: "without" }, new Set()).total).toBe(every)
    })
  })

  describe("Teams filter", () => {
    const teams = [
      {
        id: "raid",
        characterIds: ["ultraTitus", "ultraCalgar"],
        mowIds: ["ultraDreadnought"],
      },
      { id: "war", characterIds: ["ultraTitus", "blackAbaddon"], mowIds: [] },
      { id: "empty", characterIds: [], mowIds: [] },
    ]
    const roster = signedIn({
      characters: [
        character("ultraTitus"),
        character("ultraTigurius", { rank: "Gold1" }),
      ],
      mows: [],
      shards: [],
    })
    const listed = (
      overrides: Partial<CollectionQuery>,
      extras: Parameters<typeof buildCollectionView>[4] = { teams }
    ) => buildCollectionView(catalog, roster, labels, query(overrides), extras)

    it("lists the characters and Machines of War of one team", () => {
      expect(
        listed({ teams: ["raid"] }).units.map((u) => u.unit.unitId)
      ).toEqual(["ultraTitus", "ultraCalgar", "ultraDreadnought"])
    })

    it("lists the units in any picked team, each once", () => {
      const view = listed({ teams: ["raid", "war"] })
      expect(ids(view).toSorted((a, b) => a.localeCompare(b))).toEqual([
        "blackAbaddon",
        "ultraCalgar",
        "ultraDreadnought",
        "ultraTitus",
      ])
      expect(view).toMatchObject({ total: 4, owned: 1, filtered: true })
    })

    it("lists nothing for a team without units or one it cannot find", () => {
      expect(listed({ teams: ["empty"] }).total).toBe(0)
      expect(listed({ teams: ["raid"] }, {}).total).toBe(0)
    })

    it("combines with the other filters, Hide unowned and the quick counts", () => {
      expect(ids(listed({ teams: ["raid"], kind: "mow" }))).toEqual([
        "ultraDreadnought",
      ])
      const hidden = listed({ teams: ["raid", "war"], hideUnowned: true })
      expect(ids(hidden)).toEqual(["ultraTitus"])
      expect(hidden.total).toBe(4)
      // Tigurius needs to ascend but is in neither team, so the chip's count leaves him out.
      expect(listed({}).quickCounts.needToAscend).toBe(1)
      expect(listed({ teams: ["raid", "war"] }).quickCounts.needToAscend).toBe(
        0
      )
    })

    it("applies without a roster", () => {
      const view = buildCollectionView(
        catalog,
        { state: "anonymous" },
        labels,
        query({ teams: ["war"] }),
        { teams }
      )
      expect(ids(view).toSorted((a, b) => a.localeCompare(b))).toEqual([
        "blackAbaddon",
        "ultraTitus",
      ])
    })
  })

  it("applies quick filters to owned units only", () => {
    const ladder = ascensionLadder([
      {
        id: "a",
        progression: "Epic:RedTwoStars",
        shards: 65,
        mythicShards: 0,
        orbs: 0,
        orbRarity: null,
      },
      {
        id: "b",
        progression: "Epic:RedThreeStars",
        shards: 85,
        mythicShards: 0,
        orbs: 0,
        orbRarity: null,
      },
      {
        id: "c",
        progression: "Legendary:RedThreeStars",
        shards: 100,
        mythicShards: 0,
        orbs: 10,
        orbRarity: "Legendary",
      },
    ] as Parameters<typeof ascensionLadder>[0])
    const roster = signedIn({
      characters: [
        character("ultraTitus", { shards: 260 }),
        character("ultraTigurius", { rank: "Gold1" }),
      ],
      mows: [],
      shards: [
        { unitId: "ultraCalgar" as UnitId, amount: 5000, mythicAmount: 0 },
      ],
    })
    const orbs = {
      imperial: [{ rarity: "Legendary" as const, amount: 10 }],
      chaos: [],
      xenos: [],
    }
    const view = (
      quick: CollectionQuery["quick"],
      extras?: Parameters<typeof buildCollectionView>[4]
    ) =>
      ids(
        buildCollectionView(catalog, roster, labels, query({ quick }), extras)
      )

    expect(view("canAscend", { ladder, orbs })).toEqual(["ultraTitus"])
    expect(view("canAscend", { ladder })).toEqual([])
    expect(view("canPromote", { ladder, orbs })).toEqual(["ultraTitus"])
    expect(view("canPromote")).toEqual([])
    expect(view("needToAscend")).toEqual(["ultraTigurius"])
    expect(
      view("readyToRankUp", {
        rankUpReady: new Set(["ultraTitus", "ultraCalgar"]),
      })
    ).toEqual(["ultraTitus"])
  })

  describe("tier grouping", () => {
    it("splits owned units by rarity, Machines of War among the characters, then unowned units", () => {
      const view = buildCollectionView(
        catalog,
        signedIn({
          characters: [
            character("ultraTitus", {
              progressionIndex: "Legendary:RedFourStars",
            }),
            character("blackHaarken", {
              progressionIndex: "Mythic:ThreeBlueStars",
            }),
            character("ultraCalgar", { progressionIndex: "Epic:RedOneStar" }),
            character("ultraTigurius", {
              progressionIndex: "Legendary:OneBlueStar",
            }),
          ],
          mows: [mowRecord("ultraDreadnought")],
          shards: [],
        }),
        labels,
        query({ sort: "rarity", group: "tier" })
      )

      const sections = tiers(view)
      expect(sections.slice(0, 3)).toEqual([
        { id: "rarity:Mythic", units: ["blackHaarken"] },
        { id: "rarity:Legendary", units: ["ultraTigurius", "ultraTitus"] },
        { id: "rarity:Epic", units: ["ultraCalgar", "ultraDreadnought"] },
      ])
      expect(sections[3]?.id).toBe("locked")
      expect(sections).toHaveLength(4)
      expect(view.tiers[0]?.tier).toEqual({ kind: "rarity", rarity: "Mythic" })
      // Every listed unit is in exactly one section, unowned ones in Locked in the list's order.
      expect(sections.flatMap((section) => section.units)).toHaveLength(
        view.units.length
      )
      expect(sections.at(-1)?.units).toEqual(
        view.units
          .filter((entry) => entry.unit.data.state !== "owned")
          .map((entry) => entry.unit.unitId)
      )
    })

    it("splits by rank at each rarity's rank cap", () => {
      const view = buildCollectionView(
        catalog,
        signedIn({
          characters: [
            character("ultraTitus", { rank: "Diamond1" }),
            character("ultraCalgar", { rank: "Adamantine1" }),
            character("blackHaarken", { rank: "Gold1" }),
            character("ultraTigurius", { rank: "Gold2" }),
            character("eldarAutarch", { rank: "Stone2" }),
          ],
          mows: [mowRecord("ultraDreadnought")],
          shards: [],
        }),
        labels,
        query({ sort: "rank", group: "tier", hideUnowned: true })
      )

      expect(view.tiers.map((section) => section.tier)).toEqual([
        {
          kind: "rank",
          rarity: "Mythic",
          from: "Adamantine1",
          to: "Adamantine2",
        },
        { kind: "rank", rarity: "Legendary", from: "Gold2", to: "Diamond3" },
        { kind: "rank", rarity: "Epic", from: "Silver2", to: "Gold1" },
        { kind: "rank", rarity: "Common", from: "Stone1", to: "Iron1" },
        // Machines of War have no rank, so they get their own section.
        { kind: "mows" },
      ])
      expect(tiers(view)[1]?.units).toEqual(["ultraTitus", "ultraTigurius"])
      expect(tiers(view).at(-1)?.units).toEqual(["ultraDreadnought"])
    })

    it("splits by ability level at each rarity's ability cap, on the higher level", () => {
      const view = buildCollectionView(
        catalog,
        signedIn({
          characters: [
            // Sum 51, but the higher level (50) needs Legendary.
            character("ultraTitus", { abilities: abilities(50, 1) }),
            // Sum 60, both within the Epic cap.
            character("ultraCalgar", { abilities: abilities(30, 30) }),
            character("blackHaarken", { abilities: abilities(1, 9) }),
            character("ultraTigurius", { abilities: abilities(8, 8) }),
          ],
          // A Machine of War sits among the characters, on its higher level (26, Rare).
          mows: [
            mowRecord("ultraDreadnought", {
              abilities: abilities(20, 26) as unknown as PlayerMow["abilities"],
            }),
          ],
          shards: [],
        }),
        labels,
        query({ sort: "abilities", group: "tier", hideUnowned: true })
      )

      expect(
        view.tiers.map((section) => [
          section.tier,
          section.units.map((entry) => entry.unit.unitId),
        ])
      ).toEqual([
        [
          { kind: "abilities", rarity: "Legendary", from: 36, to: 50 },
          ["ultraTitus"],
        ],
        [
          { kind: "abilities", rarity: "Epic", from: 27, to: 35 },
          ["ultraCalgar"],
        ],
        [
          { kind: "abilities", rarity: "Rare", from: 18, to: 26 },
          ["ultraDreadnought"],
        ],
        [
          { kind: "abilities", rarity: "Uncommon", from: 9, to: 17 },
          ["blackHaarken"],
        ],
        [
          { kind: "abilities", rarity: "Common", from: 1, to: 8 },
          ["ultraTigurius"],
        ],
      ])
    })

    it("lists units as with None under the Shards and Power sorts", () => {
      for (const sort of ["shards", "power"] as const) {
        const view = buildCollectionView(
          catalog,
          signedIn({ characters: [character("ultraTitus")], mows: [] }),
          labels,
          query({ sort, group: "tier" })
        )
        expect(view.query.group).toBe("none")
        expect(view.tiers).toEqual([])
      }
    })

    it("puts every unit in Locked without a roster and builds no tiers for other groupings", () => {
      const anonymous = buildCollectionView(
        catalog,
        { state: "anonymous" },
        labels,
        query({ group: "tier" })
      )
      expect(tiers(anonymous)).toEqual([
        {
          id: "locked",
          units: anonymous.units.map((entry) => entry.unit.unitId),
        },
      ])

      expect(
        buildCollectionView(catalog, { state: "anonymous" }, labels, query({}))
          .tiers
      ).toEqual([])
    })
  })
})

describe("buildCollectionView combat filters", () => {
  type CatalogCharacter = CollectionCatalog["characters"][number]
  const unit = (
    id: string,
    overrides: Partial<CatalogCharacter> = {}
  ): CatalogCharacter =>
    ({
      id: id as UnitId,
      name: id,
      faction: "Ultramarines",
      alliance: "Imperial",
      initialRarity: "Epic",
      meleeDamage: "Physical",
      meleeHits: 1,
      rangedDamage: null,
      rangedHits: null,
      rangeDistance: null,
      movement: 3,
      traits: [],
      activeAbilityDamage: [],
      passiveAbilityDamage: [],
      shardLocations: [],
      equipmentSlots: ["I_Crit", "I_Block", "I_Defensive"],
      ...overrides,
    }) as CatalogCharacter
  const location = (type: string, isMythic = false) =>
    ({ type, isMythic }) as CatalogCharacter["shardLocations"][number]

  const listed = (
    units: CatalogCharacter[],
    overrides: Partial<CollectionQuery>,
    roster: CollectionRoster = { state: "anonymous" }
  ) =>
    buildCollectionView({ ...catalog, characters: units }, roster, labels, {
      ...defaultCollectionQuery,
      ...overrides,
    })
      .groups.flatMap((group) => group.units)
      .filter((tile) => tile.kind === "character")
      .map((tile) => tile.unitId)
      .toSorted(compareCodeUnits)

  it("reads hits per the attack type, either count without one", () => {
    const units = [
      unit("a", { meleeHits: 4 }),
      unit("b", {
        meleeHits: 1,
        rangedHits: 3,
        rangedDamage: "Bolter",
        rangeDistance: 2,
      }),
    ]
    expect(listed(units, { hitsMin: 3, hitsMax: 4 })).toEqual(["a", "b"])
    expect(listed(units, { hitsMin: 3, hitsMax: 4, attack: "ranged" })).toEqual(
      ["b"]
    )
    expect(listed(units, { attack: "melee" })).toEqual(["a"])
    // A backwards hits range is read with its ends swapped.
    expect(listed(units, { hitsMin: 4, hitsMax: 3 })).toEqual(["a", "b"])
  })

  it("needs every picked damage type and trait", () => {
    const units = [
      unit("a", {
        meleeDamage: "Bolter",
        activeAbilityDamage: ["Psychic"],
        traits: ["Psyker", "Flying"],
      }),
      unit("b", { meleeDamage: "Bolter", traits: ["Psyker"] }),
    ]
    expect(listed(units, { damageTypes: ["Bolter", "Psychic"] })).toEqual(["a"])
    expect(listed(units, { traits: ["Psyker", "Flying"] })).toEqual(["a"])
    expect(listed(units, { damageTypes: ["Bolter"] })).toEqual(["a", "b"])
  })

  it("matches Mechanical on Living Metal", () => {
    const units = [
      unit("necron", { traits: ["LivingMetal"] }),
      unit("marine", { traits: ["Resilient"] }),
    ]
    expect(listed(units, { traits: ["Mechanical"] })).toEqual(["necron"])
  })

  it("matches movement exactly and range only for ranged characters", () => {
    const units = [
      unit("a", { movement: 4 }),
      unit("b", { rangedHits: 2, rangedDamage: "Las", rangeDistance: 3 }),
    ]
    expect(listed(units, { movement: 4 })).toEqual(["a"])
    expect(listed(units, { rangeMin: 2, rangeMax: 3 })).toEqual(["b"])
  })

  it("matches any picked shard source, or none", () => {
    const units = [
      unit("a", {
        shardLocations: [location("Elite"), location("Mirror")],
      }),
      unit("b"),
      unit("c", { shardLocations: [location("Extremis", true)] }),
    ]
    expect(listed(units, { shardSources: ["Mirror"] })).toEqual(["a"])
    expect(listed(units, { shardSources: ["Standard", "Elite"] })).toEqual([
      "a",
    ])
    // Mythic shard locations do not count as a source.
    expect(listed(units, { shardSources: ["none"] })).toEqual(["b", "c"])
  })

  it("applies signed out and leaves out Machines of War", () => {
    const view = buildCollectionView(
      { ...catalog, characters: [unit("a")] },
      { state: "anonymous" },
      labels,
      { ...defaultCollectionQuery, attack: "melee" }
    )
    expect(view.groups.flatMap((group) => group.units)).toEqual([
      expect.objectContaining({ unitId: "a", kind: "character" }),
    ])
    expect(view.query.attack).toBe("melee")
  })

  it("lists only owned units in a stars range, ends swapped when backwards", () => {
    const roster = signedIn({
      characters: [
        character("a", { progressionIndex: "Legendary:RedThreeStars" }),
        character("b", { progressionIndex: "Epic:RedThreeStars" }),
      ],
      mows: [],
      shards: [],
    })
    const units = [unit("a"), unit("b"), unit("c")]
    const range = {
      starsMin: "Legendary:RedFiveStars" as const,
      starsMax: "Legendary:RedThreeStars" as const,
    }
    expect(listed(units, range, roster)).toEqual(["a"])
    // Without a roster the stars range does not apply.
    expect(listed(units, range)).toEqual(["a", "b", "c"])
  })

  it("selects Missing equipment and Abilities behind level", () => {
    const roster = signedIn({
      characters: [
        character("a", {
          xpLevel: 45,
          abilities: [
            { abilityId: "a1", level: 45 },
            { abilityId: "a2", level: 40 },
          ] as PlayerCharacter["abilities"],
          equippedItems: [
            { slotId: "Slot1", equipmentId: "I_Crit_L001", level: 1 },
            { slotId: "Slot2", equipmentId: "I_Block_L001", level: 1 },
          ] as PlayerCharacter["equippedItems"],
        }),
        character("b", {
          xpLevel: 30,
          abilities: [
            { abilityId: "b1", level: 30 },
            { abilityId: "b2", level: 30 },
          ] as PlayerCharacter["abilities"],
          equippedItems: [
            { slotId: "Slot1", equipmentId: "I_Crit_L001", level: 1 },
            { slotId: "Slot2", equipmentId: "I_Block_L001", level: 1 },
            { slotId: "Slot3", equipmentId: "I_Defensive_L001", level: 1 },
          ] as PlayerCharacter["equippedItems"],
        }),
      ],
      mows: [],
      shards: [],
    })
    const units = [unit("a"), unit("b")]
    expect(listed(units, { quick: "missingEquipment" }, roster)).toEqual(["a"])
    expect(listed(units, { quick: "abilitiesBehindLevel" }, roster)).toEqual([
      "a",
    ])
  })
})
