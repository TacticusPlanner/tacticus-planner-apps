import { describe, expect, it } from "vitest"

import { allocateLevelXp } from "./level-xp-allocation"
import type { LevelXpNeed } from "./level-xp-allocation"
import { levelRules } from "@/test/fixtures/level-rules"

const bellator = (
  goalId: string,
  priority: number,
  requiredLevel: number,
  overrides: Partial<LevelXpNeed> = {}
): LevelXpNeed => ({
  goalId,
  unitKey: "Character:bellator",
  priority,
  currentLevel: 31,
  currentXp: 82000,
  requiredLevel,
  ...overrides,
})

describe("allocateLevelXp", () => {
  it("returns no entry for a goal already at its required level", () => {
    const result = allocateLevelXp(
      [bellator("done", 1, 31, { currentLevel: 42, currentXp: 400000 })],
      undefined,
      levelRules
    )
    expect(result.has("done")).toBe(false)
  })

  it("charges the raw gap and covers it with one whole book (worked Bellator example)", () => {
    // Level 32's threshold is 94,200 XP; Bellator has 82,000 → 12,200 XP. One 12,500-XP Legendary book
    // covers it whole, so Potential reaches 32 while the raw gap stays 12,200.
    const result = allocateLevelXp(
      [bellator("silver3", 1, 32)],
      [{ xpBookId: "xpLegendary", amount: 1 }],
      levelRules
    )
    expect(result.get("silver3")).toEqual({
      chargedXp: 12200,
      chainedFromLevel: null,
      potentialLevel: 32,
      remainingXp: 0,
      poolXpAvailable: 12500,
      incomeXp: 0,
      gold: 500,
    })
  })

  describe("gold (V1 Rank gold)", () => {
    it("prices held books at their own rarity and the shortfall at the selected rarity", () => {
      // 12,200 XP needed: two owned Rare books (1,000 XP, 50 gold each) are spent; a Legendary book
      // (12,500) would overshoot the 12,200 need, so V1 prices the 11,200 XP shortfall in Epic books
      // (5 x 150 gold).
      const result = allocateLevelXp(
        [bellator("g", 1, 32)],
        [{ xpBookId: "xpRare", amount: 2 }],
        levelRules,
        "Legendary"
      )
      expect(result.get("g")?.gold).toBe(2 * 50 + 5 * 150)
    })

    it("prices the whole need at the selected rarity when no books are owned", () => {
      const result = allocateLevelXp(
        [bellator("g", 1, 32)],
        [],
        levelRules,
        "Epic"
      )
      // 12,200 XP -> 5 Epic books (2,500 XP each) at 150 gold.
      expect(result.get("g")?.gold).toBe(5 * 150)
    })

    it("charges a goal already covered by a higher-priority one no gold", () => {
      const result = allocateLevelXp(
        [bellator("high", 1, 33), bellator("low", 2, 32)],
        [],
        levelRules,
        "Legendary"
      )
      expect(result.get("low")?.gold).toBe(0)
    })
  })

  it("stays at the current level when books fall short of the first level, and reports the unmet remainder", () => {
    const result = allocateLevelXp(
      [bellator("silver3", 1, 32, { currentXp: 0 })],
      [{ xpBookId: "xpLegendary", amount: 1 }],
      levelRules // 12,500 of the 94,200 needed
    )
    expect(result.get("silver3")?.potentialLevel).toBe(31)
    // 94,200 needed - 12,500 spent = 81,700 still unmet (the "additional equivalent" input).
    expect(result.get("silver3")?.remainingXp).toBe(81700)
  })

  it("reaches a partial level when owned books partly cover the need", () => {
    // 20 Legendary books = 250,000 XP covers levels 32 through 35 (200,200) but not 36 (252,200).
    const result = allocateLevelXp(
      [bellator("far", 1, 42, { currentXp: 0 })],
      [{ xpBookId: "xpLegendary", amount: 20 }],
      levelRules
    )
    expect(result.get("far")?.potentialLevel).toBe(35)
  })

  it("gives the higher-priority goal first claim on the shared book pool", () => {
    const result = allocateLevelXp(
      [
        bellator("low", 2, 32, { unitKey: "Character:other", currentXp: 0 }),
        bellator("high", 1, 32, { currentXp: 0 }),
      ],
      [{ xpBookId: "xpLegendary", amount: 8 }],
      levelRules // 100,000 XP: one goal's 94,200, none left for the other
    )
    expect(result.get("high")?.potentialLevel).toBe(32)
    expect(result.get("low")?.potentialLevel).toBe(31)
  })

  it("charges overlapping Rank milestones of one unit the shared interval once", () => {
    // Milestone A needs level 32 (12,200 XP), milestone B needs level 33 (40,200 XP from the same
    // 82,000): B is charged only the 28,000 XP beyond A's interval.
    const result = allocateLevelXp(
      [bellator("b", 2, 33), bellator("a", 1, 32)],
      [{ xpBookId: "xpLegendary", amount: 4 }],
      levelRules
    )
    expect(result.get("a")?.chargedXp).toBe(12200)
    expect(result.get("b")?.chargedXp).toBe(28000)
    expect(result.get("b")?.potentialLevel).toBe(33)
  })

  it("does not double-spend books across overlapping milestones", () => {
    const other = bellator("other", 3, 32, {
      unitKey: "Character:other",
    })
    // A takes 1 Legendary, B 3 (2 by floor division + 1 to clear the remainder): 4 books in total, so
    // a third goal on another unit finds the pool empty. Counting B's full 40,200 XP would need all 4
    // books for B alone.
    const four = allocateLevelXp(
      [bellator("a", 1, 32), bellator("b", 2, 33), other],
      [{ xpBookId: "xpLegendary", amount: 4 }],
      levelRules
    )
    expect(four.get("other")?.potentialLevel).toBe(31)
    const five = allocateLevelXp(
      [bellator("a", 1, 32), bellator("b", 2, 33), other],
      [{ xpBookId: "xpLegendary", amount: 5 }],
      levelRules
    )
    expect(five.get("other")?.potentialLevel).toBe(32)
  })

  it("charges a lower-priority goal nothing when a higher-priority goal already covers it", () => {
    const result = allocateLevelXp(
      [bellator("high", 1, 33), bellator("low", 2, 32)],
      [{ xpBookId: "xpLegendary", amount: 4 }],
      levelRules
    )
    expect(result.get("low")).toEqual({
      chargedXp: 0,
      chainedFromLevel: null,
      potentialLevel: 32,
      remainingXp: 0,
      // "high" charges 40,200 XP and spends all 4 Legendary books (50,000 XP: 3 by floor division
      // plus 1 more whole book to cover the 2,700 remainder), leaving nothing for "low".
      poolXpAvailable: 0,
      incomeXp: 0,
      gold: 0,
    })
  })

  describe("poolXpAvailable", () => {
    // Design's three-goal worked example: a 100,000-XP pool (8 Legendary books), three separate
    // units each needing 12,200 XP, processed in priority order 1, 2, 3.
    const pool = [{ xpBookId: "xpLegendary", amount: 8 }]
    const needs: LevelXpNeed[] = [
      bellator("p1", 1, 32, { unitKey: "Character:one", currentXp: 82000 }),
      bellator("p2", 2, 32, { unitKey: "Character:two", currentXp: 82000 }),
      bellator("p3", 3, 32, { unitKey: "Character:three", currentXp: 82000 }),
    ]

    it("reports the full pool for the first goal in priority order", () => {
      const result = allocateLevelXp(needs, pool, levelRules)
      expect(result.get("p1")?.poolXpAvailable).toBe(100000)
    })

    it("reports the pool net of an earlier goal's spend for the next goal", () => {
      const result = allocateLevelXp(needs, pool, levelRules)
      // p1 charges 12,200 and spends one 12,500 Legendary book (rounds up to a whole book).
      expect(result.get("p2")?.poolXpAvailable).toBe(87500)
    })

    it("reports zero once the pool is fully depleted by higher-priority goals", () => {
      const depleting: LevelXpNeed[] = [
        bellator("only", 1, 32, {
          unitKey: "Character:solo",
          currentXp: 82000,
        }),
      ]
      const result = allocateLevelXp(
        depleting,
        [{ xpBookId: "xpLegendary", amount: 1 }],
        levelRules
      )
      expect(result.get("only")?.poolXpAvailable).toBe(12500)
      expect(result.get("only")?.remainingXp).toBe(0)

      const exhausted = allocateLevelXp(
        [
          bellator("first", 1, 32, {
            unitKey: "Character:a",
            currentXp: 82000,
          }),
          bellator("second", 2, 32, {
            unitKey: "Character:b",
            currentXp: 82000,
          }),
        ],
        [{ xpBookId: "xpLegendary", amount: 1 }],
        levelRules
      )
      expect(exhausted.get("second")?.poolXpAvailable).toBe(0)
    })

    it("reports a pool that only partially covers a goal's own charged XP", () => {
      // "big" needs level 33 (40,200 XP) but only 1 Legendary book (12,500 XP) is left by its turn.
      const result = allocateLevelXp(
        [
          bellator("first", 1, 32, {
            unitKey: "Character:a",
            currentXp: 82000,
          }),
          bellator("big", 2, 33, { unitKey: "Character:b", currentXp: 82000 }),
        ],
        [{ xpBookId: "xpLegendary", amount: 2 }],
        levelRules
      )
      expect(result.get("big")?.chargedXp).toBe(40200)
      expect(result.get("big")?.poolXpAvailable).toBe(12500)
    })
  })

  describe("incomeXp", () => {
    const solo = (goalId: string, priority: number, requiredLevel = 32) =>
      bellator(goalId, priority, requiredLevel, {
        unitKey: `Character:${goalId}`,
      })

    it("adds up what every higher-priority goal still has to earn", () => {
      const result = allocateLevelXp(
        [solo("first", 1), solo("second", 2)],
        undefined,
        levelRules
      )
      expect(result.get("first")?.incomeXp).toBe(12_200)
      expect(result.get("second")?.incomeXp).toBe(24_400)
    })

    it("needs no income for a goal the owned books cover", () => {
      // One Legendary book covers the first goal's 12,200 XP whole; nothing is left for the second.
      const books = [{ xpBookId: "xpLegendary", amount: 1 }]
      const result = allocateLevelXp(
        [solo("first", 1), solo("second", 2)],
        books,
        levelRules
      )
      expect(result.get("first")?.incomeXp).toBe(0)
      expect(result.get("second")?.incomeXp).toBe(12_200)
    })

    it("dates a goal another goal of the unit covers by the part it needs", () => {
      const result = allocateLevelXp(
        [bellator("high", 1, 33), bellator("low", 2, 32)],
        undefined,
        levelRules
      )
      expect(result.get("high")?.incomeXp).toBe(40_200)
      expect(result.get("low")?.incomeXp).toBe(12_200)
    })

    it("takes nothing for a manual goal, and starts the unit's next goal where it ends", () => {
      const result = allocateLevelXp(
        [
          bellator("manual", 1, 32, { manual: true }),
          bellator("next", 2, 33),
          solo("other", 3),
        ],
        undefined,
        levelRules
      )
      expect(result.has("manual")).toBe(false)
      expect(result.get("next")).toMatchObject({
        chainedFromLevel: 32,
        chargedXp: 28_000,
        incomeXp: 28_000,
      })
      expect(result.get("other")?.incomeXp).toBe(40_200)
    })
  })
})
