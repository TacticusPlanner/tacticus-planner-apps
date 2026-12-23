import { describe, expect, it } from "vitest"
import { upgradeIdSchema } from "@workspace/game-domain"

import type { GoalMaterial } from "@/features/goal-planning"

import {
  goalMaterialsView,
  hasMaterialsList,
  predictedTargetReason,
} from "./goal-materials-view"

function material(
  label: string,
  overrides: Partial<GoalMaterial> = {}
): GoalMaterial {
  const need = overrides.need ?? 5
  const held = overrides.held ?? 0
  return {
    id: upgradeIdSchema.parse(label),
    label,
    rarity: "Common",
    crafted: false,
    need,
    held,
    missing: need - held,
    takenAhead: 0,
    ...overrides,
  }
}

describe("predictedTargetReason", () => {
  it("names what isn't released yet, and nothing for a released target", () => {
    const rank = (target: string) =>
      predictedTargetReason("Character", { kind: "Rank", target } as never)
    const ability = (entityType: "Character" | "Mow", targetPassive: number) =>
      predictedTargetReason(entityType, {
        kind: "Ability",
        targetActive: 50,
        targetPassive,
      } as never)

    expect(rank("Adamantine3")).toBe("rank")
    expect(rank("Adamantine2")).toBeUndefined()
    expect(ability("Mow", 61)).toBe("abilityLevel")
    expect(ability("Mow", 60)).toBeUndefined()
  })

  it("reads the configured target of a unit that isn't owned or synced", () => {
    const unowned = (
      entityType: "Character" | "Mow",
      preview?: Record<string, unknown>
    ) =>
      predictedTargetReason(entityType, { kind: "Unknown", preview } as never)

    expect(unowned("Character", { kind: "Rank", target: "Adamantine3" })).toBe(
      "rank"
    )
    expect(
      unowned("Mow", { kind: "Ability", targetActive: 63, targetPassive: 1 })
    ).toBe("abilityLevel")
    expect(unowned("Character")).toBeUndefined()
  })
})

describe("hasMaterialsList", () => {
  it("covers Rank and Upgrade goals and a Machine of War's abilities", () => {
    const has = (goalType: string, entityType = "Character") =>
      hasMaterialsList({ goalType, entityType } as never, false)

    expect(has("Rank")).toBe(true)
    expect(has("Upgrade")).toBe(true)
    expect(has("Ability", "Mow")).toBe(true)
    expect(has("Ability")).toBe(false)
    expect(has("Ascension")).toBe(false)
    expect(has("Unlock")).toBe(false)
  })

  it("leaves out a reached goal", () => {
    expect(
      hasMaterialsList({ goalType: "Rank", entityType: "Character" }, true)
    ).toBe(false)
  })
})

describe("goalMaterialsView", () => {
  const materials = [
    material("few", { need: 2 }),
    material("held", { need: 3, held: 3 }),
    material("b", { need: 9 }),
    material("a", { need: 9 }),
    material("epic", { rarity: "Epic", need: 1 }),
    material("made", { rarity: "Epic", crafted: true, need: 1, held: 1 }),
  ]
  const labels = (view: ReturnType<typeof goalMaterialsView>) =>
    view.groups.map((group) => [
      group.rarity,
      ...group.rows.map((row) => row.label),
    ])

  it("groups by rarity, highest first, the most missing first and then by name", () => {
    const view = goalMaterialsView(materials, "base", false)

    expect(labels(view)).toEqual([
      ["Epic", "epic"],
      ["Common", "a", "b", "few", "held"],
    ])
    expect(view).toMatchObject({ ready: 1, total: 5 })
  })

  it("hides what is ready on Missing only without changing the count", () => {
    const view = goalMaterialsView(materials, "base", true)

    expect(labels(view)[1]).toEqual(["Common", "a", "b", "few"])
    expect(view).toMatchObject({ ready: 1, total: 5 })
  })

  it("lists crafted upgrades apart from base materials", () => {
    expect(labels(goalMaterialsView(materials, "crafted", false))).toEqual([
      ["Epic", "made"],
    ])
    expect(goalMaterialsView(materials, "crafted", true).groups).toEqual([])
  })
})
