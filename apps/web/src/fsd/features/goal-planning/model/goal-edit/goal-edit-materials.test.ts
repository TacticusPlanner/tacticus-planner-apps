import { describe, expect, it } from "vitest"
import { Rank, rankIndex, upgradeIdSchema } from "@workspace/game-domain"

import type { GoalDetail } from "@/entities/goal"
import type {
  Character,
  UpgradeWithFarmLocations,
} from "@/entities/rank-lookup"

import { goalTargetDraftFromDetail } from "../target-edit/goal-target-edit"
import type { GoalTargetDraft } from "../target-edit/goal-target-edit"
import { goalEditMaterials } from "./goal-edit-materials"
import type { GoalEditPlayerData } from "./goal-edit-materials"

type Params = Parameters<typeof goalEditMaterials>[0]

const gem = upgradeIdSchema.parse("gem")
const ammo = upgradeIdSchema.parse("ammo")
const relic = upgradeIdSchema.parse("relic")

const upgrade = (
  id: typeof gem,
  recipe: UpgradeWithFarmLocations["recipe"] = []
): UpgradeWithFarmLocations => ({
  id,
  label: id,
  rarity: "Legendary",
  stat: "health",
  crafted: recipe.length > 0,
  recipe,
  farmLocations: [],
})

// Every character's Adamantine II row (the predicted one) takes 9 gems, inside three crafted relics.
const catalog = {
  getCharacter: (id: string) =>
    ({
      id,
      name: id,
      rankUpUpgrades: [
        { rank: Rank.Adamantine1, upgradeIds: [ammo, ammo] },
        { rank: Rank.Adamantine2, upgradeIds: [relic, relic, relic] },
      ],
    }) as unknown as Character,
  charactersById: new Map(),
  mowsById: new Map(),
  ascensionCostsById: new Map(),
  unlockShardCostsById: new Map(),
  upgradesById: new Map([
    [gem, upgrade(gem)],
    [ammo, upgrade(ammo)],
    [relic, upgrade(relic, [{ material: gem, count: 3 }])],
  ]),
} as unknown as Params["catalog"]

const config = {
  rank: null,
  progression: null,
  ability: null,
  upgrade: null,
  farmingStrategy: "TotalUpgrades",
  acquisitionSources: null,
  farmingLocationIds: null,
}

const goal = (overrides: Record<string, unknown>) =>
  ({
    entityType: "Character",
    status: "Active",
    linkedGoalIds: [],
    ...overrides,
  }) as unknown as GoalDetail

const rankGoal = (
  goalId: string,
  overrides: Record<string, unknown> = {},
  start: Rank = Rank.Adamantine2
) =>
  goal({
    goalId,
    entityId: goalId,
    goalType: "Rank",
    config: {
      ...config,
      rank: {
        start: rankIndex(start),
        startPointFive: false,
        startAppliedUpgrades: 0,
        end: rankIndex(Rank.Adamantine3),
        endPointFive: false,
        endAppliedUpgrades: 0,
      },
    },
    ...overrides,
  })

const player = (
  stock: Record<string, number>,
  characters: Record<string, unknown>[] = []
): GoalEditPlayerData => ({
  characters: new Map(
    characters.map((entry) => [entry.unitId as string, entry])
  ) as unknown as GoalEditPlayerData["characters"],
  mows: new Map(),
  inventoryUpgrades: Object.entries(stock).map(([upgradeId, amount]) => ({
    upgradeId,
    amount,
  })) as unknown as GoalEditPlayerData["inventoryUpgrades"],
})

/** What the goal's own edit window shows, unedited unless `overrides` say so. */
const edited = (
  goalId: string,
  inFlight: readonly GoalDetail[],
  overrides: Partial<Params> = {}
) => {
  const detail = inFlight.find((entry) => entry.goalId === goalId)!
  return goalEditMaterials({
    detail,
    target: goalTargetDraftFromDetail(detail)!,
    linkedGoalIds: [],
    priorityPosition: inFlight.indexOf(detail) + 1,
    inFlight,
    catalog,
    player: player({ gem: 7 }),
    ...overrides,
  })
}
const missing = (result: ReturnType<typeof goalEditMaterials>) =>
  Object.fromEntries(result.materials.map((entry) => [entry.id, entry.missing]))

describe("goalEditMaterials", () => {
  const four = ["kariyan", "trajann", "aesoth", "atlacoya"].map((id) =>
    rankGoal(id)
  )

  it("counts the stock once across goals that need the same material (REQ-322)", () => {
    const shown = four.map((entry) => missing(edited(entry.goalId, four)).gem)

    // 4 x 9 needed, 7 owned: 29 short, as Inventory says.
    expect(shown).toEqual([2, 9, 9, 9])
  })

  it("says how much of the stock goals ranked ahead use", () => {
    expect(edited("kariyan", four).materials).toMatchObject([
      { id: gem, held: 7, missing: 2, takenAhead: 0 },
    ])
    expect(edited("trajann", four).materials).toMatchObject([
      { id: gem, held: 0, missing: 9, takenAhead: 7 },
    ])
  })

  it("follows the priority being edited", () => {
    const result = edited("atlacoya", four, { priorityPosition: 1 })

    expect(missing(result)).toEqual({ gem: 2 })
  })

  it("gives crafted items to the goal ranked ahead, without taking them apart", () => {
    const stock = { player: player({ relic: 4 }) }

    expect(missing(edited("kariyan", four, stock))).toEqual({})
    expect(missing(edited("trajann", four, stock))).toEqual({ gem: 6 })
  })

  it("lets a paused goal ahead take nothing, and counts the whole stock for a paused goal", () => {
    const paused = [
      rankGoal("kariyan", { status: "Paused" }),
      rankGoal("trajann"),
      rankGoal("aesoth", { status: "Paused" }),
    ]

    expect(missing(edited("trajann", paused))).toEqual({ gem: 2 })
    expect(missing(edited("aesoth", paused))).toEqual({ gem: 2 })
  })

  it("follows the edited target and leaves out what an earlier goal of the unit covers", () => {
    const first = rankGoal("first", { entityId: "hero" })
    const second = rankGoal("second", { entityId: "hero" }, Rank.Adamantine1)
    const none = { player: player({}) }

    expect(edited("second", [first, second], none)).toMatchObject({
      coverage: "partial",
      materials: [{ id: ammo, missing: 2 }],
    })
    expect(edited("first", [second, first], none)).toEqual({
      coverage: "full",
      materials: [],
    })
    const target: GoalTargetDraft = {
      kind: "Rank",
      end: Rank.Adamantine2,
      additional: "None",
    }
    expect(edited("second", [second], { ...none, target })).toMatchObject({
      coverage: undefined,
      materials: [{ id: ammo, missing: 2 }],
    })
  })

  it("counts from the synced rank and the upgrades applied on it", () => {
    const hero = rankGoal("hero", {}, Rank.Adamantine1)
    const at = (rank: Rank, appliedUpgradeSlots: number[]) =>
      missing(
        edited("hero", [hero], {
          player: player({}, [{ unitId: "hero", rank, appliedUpgradeSlots }]),
        })
      )

    expect(at(Rank.Adamantine1, [0])).toEqual({ ammo: 1, gem: 9 })
    expect(at(Rank.Adamantine2, [0, 1])).toEqual({ gem: 3 })
    expect(at(Rank.Adamantine3, [])).toEqual({})
  })

  it("skips an Upgrade quantity that is empty or out of bounds while it is typed", () => {
    const farm = goal({
      goalId: "farm",
      entityId: "hero",
      goalType: "Upgrade",
      config: {
        ...config,
        upgrade: { targets: [{ upgradeId: gem, quantity: 10 }] },
      },
    })
    const typed = (quantity: number) =>
      missing(
        edited("farm", [farm], {
          target: {
            kind: "Upgrade",
            targets: [
              { upgradeId: gem, quantity },
              { upgradeId: ammo, quantity: 1 },
            ],
            rankRange: null,
            activeRange: null,
            passiveRange: null,
          },
        })
      )

    expect(typed(12)).toEqual({ gem: 5, ammo: 1 })
    expect(typed(Number.NaN)).toEqual({ ammo: 1 })
    expect(typed(1e9)).toEqual({ ammo: 1 })
  })
})
