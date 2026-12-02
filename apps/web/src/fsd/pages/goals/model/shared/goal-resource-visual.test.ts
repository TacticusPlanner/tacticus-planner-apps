import { describe, expect, it } from "vitest"
import { upgradeIdSchema } from "@workspace/game-domain"

import { goalResourceVisual } from "./goal-resource-visual"

const ceramite = upgradeIdSchema.parse("upg-ceramite")
const upgradesById = new Map([
  [ceramite, { rarity: "Rare" as const, crafted: false }],
])

describe("goalResourceVisual", () => {
  it("draws an upgrade with its catalog rarity", () => {
    expect(goalResourceVisual(ceramite, upgradesById)).toEqual({
      kind: "upgrade",
      id: ceramite,
      rarity: "Rare",
      crafted: false,
    })
  })

  it("draws shards and mythic shards with the unit's portrait", () => {
    expect(goalResourceVisual("shard:ultraCalgar", upgradesById)).toEqual({
      kind: "shard",
      unitId: "ultraCalgar",
    })
    expect(
      goalResourceVisual("mythic-shard:ultraCalgar", upgradesById)
    ).toEqual({ kind: "shard", unitId: "ultraCalgar" })
  })

  it("has no visual for an upgrade the catalog doesn't know", () => {
    expect(goalResourceVisual("upg-unknown", upgradesById)).toBeUndefined()
  })
})
