import { describe, expect, it } from "vitest"

import type { GuildWar } from "./types"
import { warUsage } from "./war-stats"

const unit = (unitId: string) => ({ unitId })

const war = (synced: boolean) =>
  ({
    tokensUsed: 6,
    deployedUnitIds: ["a", "b", "c", "d"],
    sync: synced ? { tokensUsed: 6 } : null,
    attacks: [
      { characters: [unit("a")], mow: unit("m") },
      { characters: [], mow: null },
    ],
  }) as unknown as GuildWar

describe("warUsage", () => {
  it("blocks every deployed unit and used token of a war logged by hand", () => {
    const usage = warUsage(war(false), 10)

    expect([...usage.taken]).toEqual(["a", "b", "c", "d"])
    expect(usage.usedInGame.size).toBe(0)
    expect(usage.tokensLeft).toBe(4)
  })

  it("blocks only the logged attacks' units and tokens of a synced war", () => {
    const usage = warUsage(war(true), 10)

    expect([...usage.taken]).toEqual(["a", "m"])
    expect([...usage.usedInGame]).toEqual(["b", "c", "d"])
    expect(usage.tokensLeft).toBe(8)
  })

  it("has every token left without a war", () => {
    expect(warUsage(null, 10).tokensLeft).toBe(10)
  })
})
