import { describe, expect, it } from "vitest"

import { lysanderEvent } from "@/test/fixtures/legendary-events"
import {
  lysanderBattleNpcs,
  lysanderBattles,
} from "@/test/fixtures/lysander-battles"

import { laneEnemyFactions } from "./lane-enemies"

const npcsById = new Map(lysanderBattleNpcs.map((npc) => [npc.id, npc]))

const npc = (factionId: string) => ({ factionId, traits: [] })

const battle = (id: string, enemies: { id: string; count: number }[]) => ({
  id,
  waves: [{ enemies }],
})

describe("laneEnemyFactions", () => {
  it("names each Lysander lane's enemy faction from its waves", () => {
    expect(
      laneEnemyFactions(lysanderEvent.alpha, lysanderBattles, npcsById)
    ).toEqual(["Orks"])
    expect(
      laneEnemyFactions(lysanderEvent.beta, lysanderBattles, npcsById)
    ).toEqual(["BlackTemplars"])
    expect(
      laneEnemyFactions(lysanderEvent.gamma, lysanderBattles, npcsById)
    ).toEqual(["BlackLegion"])
  })

  it("orders mixed factions by enemy count, ties by id, over the lane's battles only", () => {
    const npcs = new Map([
      ["ts", npc("ThousandSons")],
      ["bl", npc("BlackLegion")],
      ["dg", npc("DeathGuard")],
      ["we", npc("WorldEaters")],
    ])
    const battles = [
      battle("a-1", [
        { id: "bl", count: 2 },
        { id: "ts", count: 3 },
      ]),
      battle("a-2", [
        { id: "ts", count: 2 },
        { id: "dg", count: 2 },
        { id: "unknown", count: 9 },
      ]),
      battle("b-1", [{ id: "we", count: 50 }]),
    ]
    expect(
      laneEnemyFactions({ battleIds: ["a-1", "a-2"] }, battles as never, npcs)
    ).toEqual(["ThousandSons", "BlackLegion", "DeathGuard"])
  })

  it("is empty for a lane without served battles", () => {
    expect(
      laneEnemyFactions({ battleIds: ["missing"] }, lysanderBattles, npcsById)
    ).toEqual([])
  })
})
