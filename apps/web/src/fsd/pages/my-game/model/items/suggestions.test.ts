import { describe, expect, it } from "vitest"

import type { DefenceLean } from "./defence-lean"
import { testItem, testOwnedCharacter } from "./items-fixtures"
import type { Loadout, LoadoutScorer } from "./loadout"
import type { CatalogItem, OwnedCharacter, OwnedItems } from "./owned-items"
import { compareCopies, suggestItems, suggestedCopies } from "./suggestions"

/** Spare stacks as [item, level, count]. */
type Stack = [CatalogItem, number, number]

function owned(characters: OwnedCharacter[], stacks: Stack[]): OwnedItems {
  const pieces = new Map<string, OwnedItems["pieces"][number]>()
  for (const [item, level, spare] of stacks) {
    const piece = pieces.get(item.id) ?? { item, levels: [], spare: 0, worn: 0 }
    piece.levels.push({ level, spare, wearers: [] })
    piece.spare += spare
    pieces.set(item.id, piece)
  }
  return { pieces: [...pieces.values()], characters, unknownCopies: 0 }
}

const run = (
  characters: OwnedCharacter[],
  stacks: Stack[],
  extra: CatalogItem[] = []
) => {
  const items = new Map([...ALL_ITEMS, ...extra].map((item) => [item.id, item]))
  return suggestItems(owned(characters, stacks), items)
}

const epicCrit = testItem("epicCrit", { rarity: "Epic", chance: 25 })
const rareCrit = testItem("rareCrit", { rarity: "Rare", chance: 35 })
const rareCrit20 = testItem("rareCrit20", { rarity: "Rare", chance: 20 })
const legendaryCrit = testItem("legendaryCrit", { rarity: "Legendary" })
const mythicCrit = testItem("mythicCrit", { rarity: "Mythic" })
const rareArmour = testItem("rareArmour", { type: "I_Defensive" })
const rareArmour2 = testItem("rareArmour2", { type: "I_Defensive" })
const uncommonArmour = testItem("uncommonArmour", {
  type: "I_Defensive",
  rarity: "Uncommon",
})
const critBooster = testItem("critBooster", { type: "I_Booster_Crit" })
const rareBlock = testItem("rareBlock", { type: "I_Block" })
const relic = testItem("relic", {
  rarity: "Mythic",
  isRelic: true,
  allowedUnits: ["titus", "calgar", "tigurius"],
})

const ALL_ITEMS = [
  epicCrit,
  rareCrit,
  rareCrit20,
  legendaryCrit,
  mythicCrit,
  rareArmour,
  rareArmour2,
  uncommonArmour,
  critBooster,
  rareBlock,
  relic,
]

/** A character whose each slot may take the test items of that slot's type, as the catalog's
 *  eligible lists do. */
const typed = (
  id: string,
  slots: string[],
  options: Parameters<typeof testOwnedCharacter>[3] = {}
): OwnedCharacter => ({
  ...testOwnedCharacter(id, slots, [], options),
  eligible: slots.map(
    (slot) =>
      new Set(
        ALL_ITEMS.filter((item) => item.type === slot).map((item) => item.id)
      )
  ),
})

const crits = [
  "epicCrit",
  "rareCrit",
  "rareCrit20",
  "legendaryCrit",
  "mythicCrit",
  "relic",
]
const hero = (
  id: string,
  options: Parameters<typeof testOwnedCharacter>[3] = {}
) => testOwnedCharacter(id, ["I_Crit"], crits, options)

const worn = (itemId: string, level: number) =>
  hero("titus", { worn: [{ slotIndex: 0, itemId, level }] })
const reason = (character: OwnedCharacter, stacks: Stack[]) =>
  run([character], stacks).characters[0]?.suggestions[0]?.reason
const itemOf = (id: string) => ALL_ITEMS.find((item) => item.id === id)

const mythicHero = (id: string, level?: number) =>
  testOwnedCharacter(id, ["I_Crit"], [...crits, "otherMythic"], {
    progression: "Mythic:OneBlueStar",
    worn:
      level === undefined
        ? []
        : [{ slotIndex: 0, itemId: "mythicCrit", level }],
  })

describe("suggestItems", () => {
  it("fills an empty slot with the best spare: rarity before level", () => {
    const result = run(
      [hero("titus")],
      [
        [rareCrit, 10, 1],
        [epicCrit, 1, 1],
      ]
    )
    expect(result.characters).toEqual([
      {
        characterId: "titus",
        faction: "Ultramarines",
        rarity: "Legendary",
        suggestions: [
          expect.objectContaining({
            slotIndex: 0,
            locked: false,
            next: { itemId: "epicCrit", level: 1 },
            reason: { kind: "empty" },
          }),
        ],
      },
    ])
  })

  it("leaves a slot alone while it holds an item the catalog doesn't know", () => {
    const character = hero("titus", {
      worn: [{ slotIndex: 0, itemId: "newCrit", level: 1, unknown: true }],
    })
    expect(run([character], [[epicCrit, 1, 1]]).characters).toEqual([])
  })

  it("swaps in a higher rarity, a higher level, or a higher chance, and says why", () => {
    expect(reason(worn("rareCrit", 5), [[epicCrit, 1, 1]])).toEqual({
      kind: "rarity",
      from: "Rare",
      to: "Epic",
    })
    expect(reason(worn("rareCrit", 3), [[rareCrit20, 5, 1]])).toEqual({
      kind: "level",
      from: 3,
      to: 5,
    })
    expect(reason(worn("rareCrit20", 3), [[rareCrit, 3, 1]])).toEqual({
      kind: "chance",
      from: 20,
      to: 35,
    })
    expect(reason(worn("rareCrit", 3), [[rareCrit20, 3, 1]])).toBeUndefined()
  })

  it("never swaps Defensive items at the same rarity and level", () => {
    const character = typed("titus", ["I_Defensive"], {
      worn: [{ slotIndex: 0, itemId: "rareArmour", level: 3 }],
    })
    expect(
      run([character], [[rareArmour2, 3, 1]], [rareArmour]).characters
    ).toEqual([])
    expect(
      run([character], [[rareArmour2, 4, 1]], [rareArmour]).characters[0]
        ?.suggestions[0]?.reason
    ).toEqual({ kind: "level", from: 3, to: 4 })
  })

  it("keeps a worn Mythic item bound unless a higher level copy of it is spare", () => {
    const otherMythic = testItem("otherMythic", {
      rarity: "Mythic",
      chance: 40,
    })
    expect(
      run([mythicHero("titus", 3)], [[otherMythic, 10, 1]], [otherMythic])
        .characters
    ).toEqual([])
    expect(
      run([mythicHero("titus", 3)], [[mythicCrit, 2, 1]]).characters
    ).toEqual([])

    // The higher copy binds and unbinds the worn one, which goes to the next character.
    const result = run(
      [mythicHero("titus", 3), mythicHero("calgar")],
      [[mythicCrit, 5, 1]]
    )
    expect(
      result.characters.map(({ characterId, suggestions }) => ({
        characterId,
        next: suggestions[0]?.next,
        binds: suggestions[0]?.binds,
      }))
    ).toEqual([
      {
        characterId: "titus",
        next: { itemId: "mythicCrit", level: 5 },
        binds: { unbinds: 3 },
      },
      {
        characterId: "calgar",
        next: { itemId: "mythicCrit", level: 3 },
        binds: {},
      },
    ])
  })

  it("marks a Mythic spare as binding, and never plans two copies of one for a character", () => {
    const twoSlots = testOwnedCharacter("titus", ["I_Crit", "I_Crit"], crits, {
      progression: "Mythic:OneBlueStar",
    })
    const result = run([twoSlots], [[mythicCrit, 5, 2]])
    expect(result.characters[0]?.suggestions).toEqual([
      expect.objectContaining({
        next: { itemId: "mythicCrit", level: 5 },
        binds: {},
      }),
    ])
    expect(
      run([hero("calgar")], [[rareCrit, 1, 1]]).characters[0]?.suggestions[0]
        ?.binds
    ).toBeUndefined()
  })

  it("skips items above the character's rarity", () => {
    const epicHero = hero("calgar", { progression: "Epic:RedOneStar" })
    expect(
      run(
        [epicHero],
        [
          [legendaryCrit, 1, 1],
          [rareCrit, 2, 1],
        ]
      ).characters[0]?.suggestions[0]?.next
    ).toEqual({ itemId: "rareCrit", level: 2 })
  })

  it("fills a booster only once its base slot is worn or suggested", () => {
    const character = typed("titus", ["I_Booster_Crit", "I_Crit"])
    expect(run([character], [[critBooster, 1, 1]]).characters).toEqual([])
    const both = run(
      [character],
      [
        [critBooster, 1, 1],
        [rareCrit, 1, 1],
      ]
    ).characters[0]?.suggestions
    expect(both?.map((s) => s.next.itemId)).toEqual(["critBooster", "rareCrit"])
  })

  it("shares one pool of spares: the most progressed character picks first", () => {
    const result = run(
      [
        hero("rookie", { progression: "Rare:FourStars" }),
        hero("veteran", { progression: "Legendary:RedFiveStars" }),
      ],
      [
        [epicCrit, 1, 1],
        [rareCrit, 1, 1],
      ]
    )
    expect(
      result.characters.map((c) => [
        c.characterId,
        c.suggestions[0]?.next.itemId,
      ])
    ).toEqual([
      ["veteran", "epicCrit"],
      ["rookie", "rareCrit"],
    ])
  })

  it("plans a slot that isn't open yet last, and marks it locked", () => {
    const slots = ["I_Crit", "I_Defensive", "I_Defensive"]
    const young = typed("young", slots, { progression: "Rare:FourStars" })
    const younger = typed("younger", slots, {
      progression: "Uncommon:FourStars",
    })
    // Three spare armours fill every open Defensive slot; the younger character's third slot
    // (not open below Rare 4 stars) only gets a fourth.
    const result = run([young, younger], [[uncommonArmour, 1, 3]])
    const plan = Object.fromEntries(
      result.characters.map((c) => [
        c.characterId,
        c.suggestions.map((s) => [s.slotIndex, s.locked]),
      ])
    )
    expect(plan).toEqual({
      young: [
        [1, false],
        [2, false],
      ],
      younger: [[1, false]],
    })
    const more = run([young, younger], [[uncommonArmour, 1, 4]])
    expect(
      more.characters[1]?.suggestions.map((s) => [s.slotIndex, s.locked])
    ).toEqual([
      [1, false],
      [2, true],
    ])
  })

  it("never puts a relic in a slot, and lists spare relics with who could wear them", () => {
    const result = run(
      [
        hero("titus", { progression: "Mythic:OneBlueStar" }),
        hero("calgar", { progression: "Legendary:RedFiveStars" }),
      ],
      [[relic, 4, 1]]
    )
    expect(result.characters).toEqual([])
    expect(result.relics).toEqual([
      {
        item: relic,
        copies: [{ level: 4, spare: 1 }],
        wearers: [
          { characterId: "titus", status: "ready" },
          { characterId: "calgar", status: "needsMythic" },
          { characterId: "tigurius", status: "notOwned" },
        ],
      },
    ])
  })

  it("counts the copies it hands out, for Reclaim to keep", () => {
    const result = run([hero("titus"), hero("calgar")], [[rareCrit, 2, 3]])
    expect(suggestedCopies(result)).toEqual(
      new Map([["rareCrit", new Map([[2, 2]])]])
    )
  })
})

/** A scorer whose power is 1,000 plus each worn copy's `value` (by item id) times its level, and
 *  whose crits per attack are the worn copies' `crits` summed over `hits` hits. */
function fakeScorer(
  value: Record<string, number>,
  {
    hits = 6,
    crits = {},
    unknown = [],
  }: {
    hits?: number
    crits?: Record<string, number>
    unknown?: string[]
  } = {}
): LoadoutScorer & { seen: Loadout[] } {
  const seen: Loadout[] = []
  const copies = (loadout: Loadout) =>
    loadout.filter((copy) => copy !== undefined)
  return {
    seen,
    power(characterId, loadout) {
      seen.push(loadout)
      if (unknown.includes(characterId)) return null
      return copies(loadout).reduce(
        (sum, copy) => sum + (value[copy.itemId] ?? 0) * copy.level,
        1000
      )
    },
    crits(characterId, loadout) {
      if (unknown.includes(characterId)) return null
      return {
        hits,
        expected: copies(loadout).reduce(
          (sum, copy) => sum + (crits[copy.itemId] ?? 0),
          0
        ),
      }
    },
  }
}

const scored = (
  characters: OwnedCharacter[],
  stacks: Stack[],
  scorer: LoadoutScorer
) =>
  suggestItems(
    owned(characters, stacks),
    new Map(ALL_ITEMS.map((item) => [item.id, item])),
    scorer
  )

describe("suggestItems with power", () => {
  it("picks the spare that adds the most power, even at a lower chance", () => {
    const result = scored(
      [worn("rareCrit20", 1)],
      [[rareCrit, 1, 1]],
      fakeScorer({ rareCrit20: 30, rareCrit: 20 })
    )
    expect(result.characters).toEqual([])

    const knife = scored(
      [worn("rareCrit", 1)],
      [[rareCrit20, 1, 1]],
      fakeScorer({ rareCrit20: 30, rareCrit: 20 })
    )
    expect(knife.characters[0]?.suggestions[0]).toEqual(
      expect.objectContaining({
        next: { itemId: "rareCrit20", level: 1 },
        reason: { kind: "power" },
        power: { from: 1020, to: 1030 },
        gain: 10,
      })
    )
  })

  it("skips a higher rarity that lowers power, and keeps the reason when it raises it", () => {
    expect(
      scored(
        [worn("rareCrit", 5)],
        [[epicCrit, 1, 1]],
        fakeScorer({ rareCrit: 20, epicCrit: 50 })
      ).characters
    ).toEqual([])
    expect(
      scored(
        [worn("rareCrit", 1)],
        [[epicCrit, 1, 1]],
        fakeScorer({ rareCrit: 20, epicCrit: 50 })
      ).characters[0]?.suggestions[0]?.reason
    ).toEqual({ kind: "rarity", from: "Rare", to: "Epic" })
  })

  it("keeps rarity, level and chance order between spares of equal power", () => {
    const result = scored(
      [hero("titus")],
      [
        [rareCrit20, 1, 1],
        [rareCrit, 1, 1],
      ],
      fakeScorer({ rareCrit20: 10, rareCrit: 10 })
    )
    expect(result.characters[0]?.suggestions[0]?.next.itemId).toBe("rareCrit")
  })

  it("falls back to rarity, level and chance when power is unavailable", () => {
    const result = scored(
      [worn("rareCrit", 5)],
      [[epicCrit, 1, 1]],
      fakeScorer({ rareCrit: 20, epicCrit: 1 }, { unknown: ["titus"] })
    )
    const suggestion = result.characters[0]?.suggestions[0]
    expect(suggestion?.reason).toEqual({
      kind: "rarity",
      from: "Rare",
      to: "Epic",
    })
    expect(suggestion?.power).toBeUndefined()
    expect(suggestion?.crits).toBeUndefined()
  })

  it("shows crits per attack for a crit slot on a multi-hit character only", () => {
    const options = { crits: { rareCrit20: 0.35, rareCrit: 0.69 } }
    const values = { rareCrit20: 10, rareCrit: 20 }
    expect(
      scored(
        [worn("rareCrit20", 1)],
        [[rareCrit, 1, 1]],
        fakeScorer(values, options)
      ).characters[0]?.suggestions[0]?.crits
    ).toEqual({ hits: 6, from: 0.35, to: 0.69 })
    expect(
      scored(
        [worn("rareCrit20", 1)],
        [[rareCrit, 1, 1]],
        fakeScorer(values, { ...options, hits: 1 })
      ).characters[0]?.suggestions[0]?.crits
    ).toBeUndefined()
  })

  it("scores a booster with the crit item planned for its base slot", () => {
    const scorer = fakeScorer({ rareCrit: 20, critBooster: 5 })
    const result = scored(
      [typed("titus", ["I_Crit", "I_Booster_Crit"])],
      [
        [rareCrit, 1, 1],
        [critBooster, 1, 1],
      ],
      scorer
    )
    expect(
      result.characters[0]?.suggestions.map(({ next }) => next.itemId)
    ).toEqual(["rareCrit", "critBooster"])
    expect(scorer.seen).toContainEqual([
      { itemId: "rareCrit", level: 1 },
      { itemId: "critBooster", level: 1 },
    ])
  })

  it("scores a booster with a Block item planned too", () => {
    const result = scored(
      [typed("titus", ["I_Crit", "I_Block", "I_Booster_Crit"])],
      [
        [rareCrit, 1, 1],
        [rareBlock, 1, 1],
        [critBooster, 1, 1],
      ],
      fakeScorer({ rareCrit: 20, rareBlock: 10, critBooster: 5 })
    )
    expect(result.characters[0]?.suggestions.map(({ power }) => power)).toEqual(
      [
        { from: 1000, to: 1020 },
        { from: 1020, to: 1030 },
        { from: 1030, to: 1035 },
      ]
    )
  })
})

describe("compareCopies", () => {
  it("ranks by rarity, then level, then chance", () => {
    const ranked = [
      { itemId: "rareCrit20", level: 5 },
      { itemId: "rareCrit", level: 5 },
      { itemId: "epicCrit", level: 1 },
      { itemId: "rareCrit", level: 9 },
    ].toSorted((a, b) => compareCopies(a, b, itemOf))
    expect(ranked).toEqual([
      { itemId: "epicCrit", level: 1 },
      { itemId: "rareCrit", level: 9 },
      { itemId: "rareCrit", level: 5 },
      { itemId: "rareCrit20", level: 5 },
    ])
  })
})

/** A Defensive item whose every level gives `stats` (`hp`, `armor`). */
const defensive = (
  id: string,
  stats: Record<string, number>,
  rarity: CatalogItem["rarity"] = "Legendary"
): CatalogItem => ({
  ...testItem(id, { type: "I_Defensive", rarity }),
  levels: Array.from({ length: 5 }, (_, index) => ({
    stats: Object.fromEntries(
      Object.entries(stats).map(([stat, value]) => [stat, value + index])
    ),
  })),
})

const healthHeavy = defensive("healthHeavy", { hp: 964, armor: 242 })
const balanced = defensive("balanced", { hp: 568, armor: 318 })
const armourOnly = defensive("armourOnly", { armor: 438 })
const epicArmour = defensive("epicArmour", { armor: 260 }, "Epic")
const DEFENSIVE_ITEMS = [healthHeavy, balanced, armourOnly, epicArmour]

const tank = (worn: OwnedCharacter["worn"] = []) =>
  testOwnedCharacter(
    "titus",
    ["I_Defensive"],
    DEFENSIVE_ITEMS.map((item) => item.id),
    { worn }
  )

const leaning = (
  characters: OwnedCharacter[],
  stacks: Stack[],
  lean: DefenceLean | undefined,
  scorer?: LoadoutScorer
) =>
  suggestItems(
    owned(characters, stacks),
    new Map(DEFENSIVE_ITEMS.map((item) => [item.id, item])),
    scorer,
    lean ? new Map([["titus", lean]]) : undefined
  ).characters[0]?.suggestions[0]

describe("suggestItems on Defensive slots", () => {
  const spares: Stack[] = [
    [healthHeavy, 1, 1],
    [balanced, 1, 1],
    [armourOnly, 1, 1],
  ]

  it("keeps the rarity and level order when the character has no lean", () => {
    const suggestion = leaning([tank()], spares, undefined)
    expect(suggestion?.next.itemId).toBe("healthHeavy")
    expect(suggestion?.lean).toBeUndefined()
  })

  it("favours the most Armour or Health among spares of the same rarity", () => {
    const armour: DefenceLean = { stat: "armour", above: 80 }
    expect(leaning([tank()], spares, armour)).toEqual(
      expect.objectContaining({
        next: { itemId: "armourOnly", level: 1 },
        reason: { kind: "empty" },
        lean: armour,
      })
    )
    expect(
      leaning([tank()], spares, { stat: "health", above: 70 })?.next.itemId
    ).toBe("healthHeavy")
  })

  it("counts the level's stats: a higher level can give more of the stat", () => {
    const suggestion = leaning(
      [tank()],
      [
        [balanced, 5, 1],
        [healthHeavy, 1, 1],
      ],
      { stat: "health", above: 70 }
    )
    expect(suggestion?.next).toEqual({ itemId: "healthHeavy", level: 1 })
  })

  it("never drops a rarity for the stat", () => {
    const suggestion = leaning(
      [tank()],
      [
        [healthHeavy, 1, 1],
        [epicArmour, 5, 1],
      ],
      { stat: "armour", above: 80 }
    )
    expect(suggestion?.next.itemId).toBe("healthHeavy")
    expect(suggestion?.lean).toBeUndefined()
  })

  it("with power, takes the stat over the most Power among spares that still add Power", () => {
    const armour: DefenceLean = { stat: "armour", above: 80 }
    const scorer = fakeScorer({ healthHeavy: 30, balanced: 25, armourOnly: 20 })
    expect(leaning([tank()], spares, undefined, scorer)?.next.itemId).toBe(
      "healthHeavy"
    )
    expect(
      leaning(
        [tank([{ slotIndex: 0, itemId: "healthHeavy", level: 1 }])],
        [[armourOnly, 1, 1]],
        armour,
        fakeScorer({ healthHeavy: 30, armourOnly: 20 })
      )
    ).toBeUndefined()
    expect(
      leaning(
        [tank([{ slotIndex: 0, itemId: "balanced", level: 1 }])],
        [
          [healthHeavy, 1, 1],
          [armourOnly, 1, 1],
        ],
        armour,
        fakeScorer({ healthHeavy: 40, balanced: 20, armourOnly: 30 })
      )
    ).toEqual(
      expect.objectContaining({
        next: { itemId: "armourOnly", level: 1 },
        reason: { kind: "stat", stat: "armour" },
        power: { from: 1020, to: 1030 },
        gain: 10,
        lean: armour,
      })
    )
  })
})
