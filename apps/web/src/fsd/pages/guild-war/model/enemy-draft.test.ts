import { describe, expect, it } from "vitest"

import {
  EMPTY_ENEMY,
  capEnemy,
  enemyFields,
  enemyRanks,
  enemyRarities,
  setBuffCount,
  toggleBuff,
  withHealth,
} from "./enemy-draft"

const NO_HEALTH = { healthLeft: null, healthMax: null }

describe("enemyFields", () => {
  it("is null when nothing was entered", () => {
    expect(
      enemyFields({ characters: [], mow: null, buffs: [], boardId: null })
    ).toBeNull()
  })

  it("drops a stored outcome from the Machine of War and keeps the characters'", () => {
    const fields = enemyFields({
      characters: [
        {
          unitId: "ultraTitus",
          rarity: "Epic",
          rank: "Gold1",
          state: "killed",
        },
      ],
      mow: {
        unitId: "adeptRhino",
        rarity: "Epic",
        rank: null,
        state: "killed",
      },
      buffs: [],
      boardId: null,
    } as never)
    expect(fields?.mow?.state).toBeNull()
    expect(fields?.characters[0]?.state).toBe("killed")
  })

  it("sends the buffs with their counts and their ids, and drops half-noted Health", () => {
    const fields = enemyFields({
      ...EMPTY_ENEMY,
      characters: [
        {
          unitId: "ultraTitus",
          rarity: null,
          rank: null,
          state: "damaged",
          healthLeft: 240,
          healthMax: null,
        },
      ],
      buffs: [{ id: "EnvFortified_Local", count: 2 }],
    })
    expect(fields?.buffs).toEqual([{ id: "EnvFortified_Local", count: 2 }])
    expect(fields?.buffIds).toEqual(["EnvFortified_Local"])
    expect(fields?.characters[0]).toMatchObject(NO_HEALTH)
  })
})

describe("buff counts", () => {
  it("ticks a buff at one zone, changes its count within 1 to 15 and clears it", () => {
    const ticked = toggleBuff([], "EnvFortified_Local", true)
    expect(ticked).toEqual([{ id: "EnvFortified_Local", count: 1 }])
    expect(setBuffCount(ticked, "EnvFortified_Local", 2)).toEqual([
      { id: "EnvFortified_Local", count: 2 },
    ])
    expect(setBuffCount(ticked, "EnvFortified_Local", 99)[0]?.count).toBe(15)
    expect(toggleBuff(ticked, "EnvFortified_Local", false)).toEqual([])
  })
})

describe("withHealth", () => {
  const unit = {
    unitId: "ultraTitus",
    rarity: null,
    rank: null,
    state: null,
    ...NO_HEALTH,
  }

  it("keeps Health left within 0 and the most", () => {
    expect(withHealth(unit, 1500, 1206)).toMatchObject({
      healthLeft: 1206,
      healthMax: 1206,
    })
    expect(withHealth(unit, -3, 1206).healthLeft).toBe(0)
    expect(withHealth(unit, null, null)).toMatchObject(NO_HEALTH)
  })
})

describe("enemy options under the defenders' cap", () => {
  it("offers no rarity above the cap", () => {
    expect(enemyRarities("Rare")).toEqual(["Common", "Uncommon", "Rare"])
    expect(enemyRarities(undefined)).toHaveLength(6)
  })

  it("offers no rank above the cap's, nor above the enemy's own lower rarity", () => {
    expect(enemyRanks("Rare", null).at(-1)).toBe("Silver1")
    expect(enemyRanks("Rare", "Uncommon").at(-1)).toBe("Bronze1")
    expect(enemyRanks(undefined, null).at(-1)).toBe("Adamantine2")
  })

  it("brings noted enemies down when the cap is lowered", () => {
    const draft = capEnemy(
      {
        ...EMPTY_ENEMY,
        characters: [
          {
            unitId: "ultraTitus",
            rarity: "Legendary",
            rank: "Diamond3",
            state: "killed",
            ...NO_HEALTH,
          },
          {
            unitId: "ultraCalgar",
            rarity: null,
            rank: "Stone2",
            state: null,
            ...NO_HEALTH,
          },
        ],
        mow: {
          unitId: "adeptRhino",
          rarity: "Legendary",
          rank: null,
          state: null,
          ...NO_HEALTH,
        },
      },
      "Epic"
    )
    expect(draft.characters).toEqual([
      {
        unitId: "ultraTitus",
        rarity: "Epic",
        rank: "Gold1",
        state: "killed",
        ...NO_HEALTH,
      },
      {
        unitId: "ultraCalgar",
        rarity: null,
        rank: "Stone2",
        state: null,
        ...NO_HEALTH,
      },
    ])
    expect(draft.mow?.rarity).toBe("Epic")
  })
})
