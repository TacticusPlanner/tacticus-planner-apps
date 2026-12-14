import { describe, expect, it } from "vitest"
import { Rank, rankIndex } from "@workspace/game-domain"

import type { GoalConfig, GoalDetail } from "@/entities/goal"

import { getGoalValidationIssue } from "../shared/goal-validation"
import {
  getChangedGoalTargetIssue,
  getGoalTargetIssue,
  goalTargetDraftFromDetail,
  goalTargetEditFromDraft,
  isGoalTargetDraftChanged,
  isGoalTargetEditable,
  rankEndOptionsFor,
  rankOptionsAbove,
  progressionEndOptionsFor,
  abilityLevelOptionsFor,
  withUpgradeRange,
} from "./goal-target-edit"
import type { GoalTargetDraft } from "./goal-target-edit"

const emptyConfig: GoalConfig = {
  rank: null,
  progression: null,
  ability: null,
  farmingStrategy: "TotalUpgrades",
  acquisitionSources: null,
  farmingLocationIds: null,
  upgrade: null,
}

const noRanges = { rankRange: null, activeRange: null, passiveRange: null }

function goal(
  goalType: GoalDetail["goalType"],
  config: Partial<GoalConfig>,
  status: GoalDetail["status"] = "Active"
): GoalDetail {
  return {
    goalId: "goal-1",
    entityType: "Character",
    entityId: "hero",
    goalType,
    status,
    notes: null,
    dependsOn: [],
    linkedGoalIds: [],
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    globalPriority: 1,
    config: { ...emptyConfig, ...config },
    snapshot: null,
    projectIds: ["project-1"],
    revision: 3,
  }
}

const rankGoal = (end: number, endPointFive = false, applied = 0) =>
  goal("Rank", {
    rank: {
      start: rankIndex(Rank.Silver1),
      startPointFive: false,
      startAppliedUpgrades: 0,
      end,
      endPointFive,
      endAppliedUpgrades: applied,
    },
  })

describe("isGoalTargetEditable", () => {
  it.each(["Rank", "Ascension", "Ability", "Upgrade"] as const)(
    "offers editing for an active %s goal",
    (kind) => {
      expect(isGoalTargetEditable({ goalType: kind, status: "Active" })).toBe(
        true
      )
      expect(isGoalTargetEditable({ goalType: kind, status: "Paused" })).toBe(
        true
      )
    }
  )

  it("never offers editing for Unlock or terminal goals", () => {
    expect(isGoalTargetEditable({ goalType: "Unlock", status: "Active" })).toBe(
      false
    )
    expect(
      isGoalTargetEditable({ goalType: "Rank", status: "Completed" })
    ).toBe(false)
    expect(isGoalTargetEditable({ goalType: "Rank", status: "Archived" })).toBe(
      false
    )
  })
})

describe("goalTargetDraftFromDetail", () => {
  it("prefills the stored end rank and its additional target", () => {
    const draft = goalTargetDraftFromDetail(
      rankGoal(rankIndex(Rank.Gold1), true)
    )

    expect(draft).toEqual({
      kind: "Rank",
      end: Rank.Gold1,
      additional: "Row3",
    })
  })

  it("prefills each of the other kinds from their stored target", () => {
    expect(
      goalTargetDraftFromDetail(
        goal("Ascension", {
          progression: { start: "Common:None", end: "Rare:FourStars" },
        })
      )
    ).toEqual({ kind: "Ascension", end: "Rare:FourStars" })
    expect(
      goalTargetDraftFromDetail(
        goal("Ability", {
          ability: {
            activeStart: 1,
            activeEnd: 5,
            passiveStart: 2,
            passiveEnd: 2,
          },
        })
      )
    ).toEqual({ kind: "Ability", activeEnd: 5, passiveEnd: 2 })
    expect(
      goalTargetDraftFromDetail(
        goal("Upgrade", {
          upgrade: {
            ...noRanges,
            targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
          },
        })
      )
    ).toEqual({
      kind: "Upgrade",
      targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
      rankRange: null,
      activeRange: null,
      passiveRange: null,
    })
  })

  it("prefills an Upgrade goal's stored ranges", () => {
    expect(
      goalTargetDraftFromDetail(
        goal("Upgrade", {
          upgrade: {
            ...noRanges,
            targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
            rankRange: { start: 1, end: 4 },
          },
        })
      )
    ).toMatchObject({ rankRange: { start: 1, end: 4 }, activeRange: null })
  })

  it("has no draft for an Unlock goal", () => {
    expect(goalTargetDraftFromDetail(goal("Unlock", {}))).toBeNull()
  })
})

describe("goalTargetEditFromDraft", () => {
  it("sends only the end values of the draft's own kind", () => {
    expect(
      goalTargetEditFromDraft({
        kind: "Rank",
        end: Rank.Gold1,
        additional: "Row3",
      })
    ).toEqual({
      rank: {
        end: rankIndex(Rank.Gold1),
        endPointFive: false,
        endAppliedUpgrades: 3,
      },
    })
    expect(
      goalTargetEditFromDraft({
        kind: "Rank",
        end: Rank.Diamond2,
        additional: "Row4",
      })
    ).toEqual({
      rank: {
        end: rankIndex(Rank.Diamond2),
        endPointFive: false,
        endAppliedUpgrades: 4,
      },
    })
    expect(
      goalTargetEditFromDraft({
        kind: "Ability",
        activeEnd: 7,
        passiveEnd: 3,
      })
    ).toEqual({ ability: { activeEnd: 7, passiveEnd: 3 } })
  })

  it("round-trips a stored target unchanged", () => {
    const detail = rankGoal(rankIndex(Rank.Gold1), false, 2)
    const draft = goalTargetDraftFromDetail(detail)!

    expect(goalTargetEditFromDraft(draft).rank).toEqual({
      end: rankIndex(Rank.Gold1),
      endPointFive: false,
      endAppliedUpgrades: 2,
    })
    expect(isGoalTargetDraftChanged(detail, draft)).toBe(false)
  })
})

describe("isGoalTargetDraftChanged", () => {
  it("is true once the draft leaves the stored target", () => {
    const detail = rankGoal(rankIndex(Rank.Gold1))

    expect(
      isGoalTargetDraftChanged(detail, {
        kind: "Rank",
        end: Rank.Gold2,
        additional: "None",
      })
    ).toBe(true)
  })
})

describe("getGoalTargetIssue", () => {
  it("accepts a rank above the stored start, even if already reached in game", () => {
    const draft: GoalTargetDraft = {
      kind: "Rank",
      end: Rank.Silver2,
      additional: "None",
    }

    expect(
      getGoalTargetIssue(rankGoal(rankIndex(Rank.Gold1)), draft)
    ).toBeNull()
  })

  it("rejects a rank at or below the stored start", () => {
    expect(
      getGoalTargetIssue(rankGoal(rankIndex(Rank.Gold1)), {
        kind: "Rank",
        end: Rank.Silver1,
        additional: "None",
      })
    ).toBe("rankNotAboveStart")
  })

  it("accepts a partial-slot target on the stored start's own rank", () => {
    const detail = rankGoal(rankIndex(Rank.Gold1))
    expect(
      getGoalTargetIssue(detail, {
        kind: "Rank",
        end: Rank.Silver1,
        additional: "Row3",
      })
    ).toBeNull()
  })

  it("keeps Ability tracks independent and requires one to advance", () => {
    const detail = goal("Ability", {
      ability: { activeStart: 5, activeEnd: 8, passiveStart: 4, passiveEnd: 6 },
    })

    expect(
      getGoalTargetIssue(detail, {
        kind: "Ability",
        activeEnd: 9,
        passiveEnd: 6,
      })
    ).toBeNull()
    expect(
      getGoalTargetIssue(detail, {
        kind: "Ability",
        activeEnd: 4,
        passiveEnd: 6,
      })
    ).toBe("abilityBelowStart")
    expect(
      getGoalTargetIssue(detail, {
        kind: "Ability",
        activeEnd: 5,
        passiveEnd: 4,
      })
    ).toBe("abilityNoAdvance")
  })

  it("caps a character's Ability target at 60 and a Machine of War's at 65", () => {
    const ability = {
      activeStart: 58,
      activeEnd: 60,
      passiveStart: 58,
      passiveEnd: 60,
    }
    const character = goal("Ability", { ability })
    const mow = { ...character, entityType: "Mow" as const }
    const draft = { kind: "Ability" as const, activeEnd: 63, passiveEnd: 60 }

    expect(getGoalTargetIssue(character, draft)).toBe("abilityAboveMax")
    expect(getGoalTargetIssue(mow, draft)).toBeNull()
    expect(getGoalTargetIssue(mow, { ...draft, activeEnd: 66 })).toBe(
      "abilityAboveMax"
    )
  })

  it("rejects an Ascension target at or below the start", () => {
    const detail = goal("Ascension", {
      progression: { start: "Rare:FourStars", end: "Rare:FiveStars" },
    })

    expect(
      getGoalTargetIssue(detail, { kind: "Ascension", end: "Rare:FourStars" })
    ).toBe("progressionNotAboveStart")
  })

  it("requires every Upgrade quantity to be a positive whole number", () => {
    const detail = goal("Upgrade", {
      upgrade: {
        ...noRanges,
        targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
      },
    })
    const withQuantity = (quantity: number): GoalTargetDraft => ({
      kind: "Upgrade",
      targets: [{ upgradeId: "upgHpC014", quantity }],
      rankRange: null,
      activeRange: null,
      passiveRange: null,
    })

    expect(getGoalTargetIssue(detail, withQuantity(0))).toBe("upgradeQuantity")
    expect(getGoalTargetIssue(detail, withQuantity(1.5))).toBe(
      "upgradeQuantity"
    )
    expect(getGoalTargetIssue(detail, withQuantity(10001))).toBe(
      "upgradeQuantity"
    )
    expect(getGoalTargetIssue(detail, withQuantity(10000))).toBeNull()
    expect(getGoalTargetIssue(detail, withQuantity(4))).toBeNull()
    expect(
      getGoalTargetIssue(detail, {
        kind: "Upgrade",
        targets: [],
        rankRange: null,
        activeRange: null,
        passiveRange: null,
      })
    ).toBe("upgradeEmpty")
  })

  it("rejects an Upgrade range that does not end above its start", () => {
    const detail = goal("Upgrade", {
      upgrade: {
        ...noRanges,
        targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
      },
    })
    const draft = (rankRange: { start: number; end: number } | null) =>
      ({
        kind: "Upgrade",
        targets: [{ upgradeId: "upgHpC014", quantity: 3 }],
        rankRange,
        activeRange: null,
        passiveRange: null,
      }) as GoalTargetDraft

    expect(getGoalTargetIssue(detail, draft({ start: 3, end: 3 }))).toBe(
      "upgradeRange"
    )
    expect(getGoalTargetIssue(detail, draft({ start: 1, end: 4 }))).toBeNull()
    expect(getGoalTargetIssue(detail, draft(null))).toBeNull()
  })

  it("agrees with creation validation on shape when live progress equals the start", () => {
    // With the unit's live rank equal to the stored start, creation and editing must reject and accept
    // exactly the same Rank targets; likewise for Level — the parity guarantee behind the shared rules.
    const start = rankIndex(Rank.Silver1)
    const detail = rankGoal(rankIndex(Rank.Gold1))
    for (const end of [Rank.Iron1, Rank.Silver1, Rank.Silver2, Rank.Gold3]) {
      const creation = getGoalValidationIssue({
        hasEntityId: true,
        enabledTypes: new Set(["Rank"] as const),
        isOwned: true,
        currentRank: Rank.Silver1,
        rankEnd: end,
        currentProgression: undefined,
        progressionEnd: "Common:None",
        abilityActiveStart: 0,
        abilityActiveEnd: 1,
        abilityPassiveStart: 0,
        abilityPassiveEnd: 0,
        currentActiveAbility: 0,
        currentPassiveAbility: 0,
        upgradeFieldsValid: true,
      })
      const edit = getGoalTargetIssue(detail, {
        kind: "Rank",
        end,
        additional: "None",
      })

      expect(edit === null).toBe(creation === null)
      expect(edit === null).toBe(rankIndex(end) > start)
    }
  })
})

describe("getChangedGoalTargetIssue", () => {
  it("never flags an untouched stored target, even one below its start", () => {
    const detail = goal("Ability", {
      ability: {
        activeStart: 47,
        activeEnd: 48,
        passiveStart: 26,
        passiveEnd: 0,
      },
    })
    const stored = goalTargetDraftFromDetail(detail)!

    expect(getGoalTargetIssue(detail, stored)).toBe("abilityBelowStart")
    expect(getChangedGoalTargetIssue(detail, stored)).toBeNull()
    expect(
      getChangedGoalTargetIssue(detail, {
        ...stored,
        activeEnd: 50,
      } as GoalTargetDraft)
    ).toBe("abilityBelowStart")
    expect(
      getChangedGoalTargetIssue(detail, {
        kind: "Ability",
        activeEnd: 50,
        passiveEnd: 26,
      })
    ).toBeNull()
  })

  it("does not flag an untouched Rank or Ascension target at or below its start", () => {
    const rank = rankGoal(rankIndex(Rank.Silver1))
    const asc = goal("Ascension", {
      progression: { start: "Common:TwoStars", end: "Common:TwoStars" },
    })
    for (const detail of [rank, asc]) {
      const stored = goalTargetDraftFromDetail(detail)!
      expect(getGoalTargetIssue(detail, stored)).not.toBeNull()
      expect(getChangedGoalTargetIssue(detail, stored)).toBeNull()
    }
  })
})

describe("rankEndOptionsFor", () => {
  it("lists only ranks above the stored start", () => {
    const options = rankEndOptionsFor(rankGoal(rankIndex(Rank.Gold1)))

    expect(options[0]).toBe(Rank.Silver2)
    expect(options).not.toContain(Rank.Silver1)
  })
})

describe("target options above the start", () => {
  it("offers Ascension steps above the start only, keeping a stored step at or below it", () => {
    const options = progressionEndOptionsFor("Epic:RedTwoStars")
    expect(options[0]).toBe("Epic:RedThreeStars")
    expect(options).not.toContain("Epic:RedTwoStars")
    expect(options.some((step) => step.endsWith(":None"))).toBe(false)

    const withStored = progressionEndOptionsFor(
      "Epic:RedTwoStars",
      "Rare:FourStars"
    )
    expect(withStored[0]).toBe("Rare:FourStars")
    expect(withStored[1]).toBe("Epic:RedThreeStars")
  })

  it("offers Rank targets above the start, keeping a stored one at or below it", () => {
    expect(rankOptionsAbove(rankIndex(Rank.Gold2))[0]).toBe(Rank.Gold3)
    expect(rankOptionsAbove(rankIndex(Rank.Gold2), Rank.Gold1)[0]).toBe(
      Rank.Gold1
    )
  })

  it("offers an ability track's start (no change) and every level above it", () => {
    const options = abilityLevelOptionsFor(48)
    expect(options[0]).toBe(48)
    expect(options).not.toContain(47)
    expect(abilityLevelOptionsFor(48, 40)[0]).toBe(40)
  })

  it("runs to the given maximum level", () => {
    expect(abilityLevelOptionsFor(58).at(-1)).toBe(60)
    expect(abilityLevelOptionsFor(58, undefined, 65).at(-1)).toBe(65)
  })
})

describe("withUpgradeRange", () => {
  const draft = {
    kind: "Upgrade" as const,
    targets: [
      { upgradeId: "kept", quantity: 1 },
      { upgradeId: "dropped", quantity: 4 },
    ],
    rankRange: { start: 0, end: 2 },
    activeRange: null,
    passiveRange: null,
  }
  const required = new Map([
    ["kept", 5],
    ["other", 2],
  ])

  it("takes the new range's quantities and drops materials it doesn't need", () => {
    expect(
      withUpgradeRange(
        draft,
        { rankRange: { start: 0, end: 4 } },
        () => required
      )
    ).toEqual({
      ...draft,
      rankRange: { start: 0, end: 4 },
      targets: [{ upgradeId: "kept", quantity: 5 }],
    })
  })

  it("asks for the requirement of the range being set", () => {
    const seen: unknown[] = []
    withUpgradeRange(draft, { rankRange: { start: 1, end: 3 } }, (next) => {
      seen.push(next.rankRange)
      return required
    })
    expect(seen).toEqual([{ start: 1, end: 3 }])
  })

  it("keeps the materials when the range is cleared or nothing is known for it", () => {
    expect(
      withUpgradeRange(draft, { rankRange: null }, () => required)
    ).toEqual({
      ...draft,
      rankRange: null,
    })
    expect(
      withUpgradeRange(
        draft,
        { rankRange: { start: 0, end: 4 } },
        () => new Map()
      )
    ).toEqual({ ...draft, rankRange: { start: 0, end: 4 } })
  })
})
