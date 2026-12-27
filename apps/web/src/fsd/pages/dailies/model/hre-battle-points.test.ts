import { unitIdSchema } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import { hreBattlePoints } from "./hre-battle-points"
import type { PoweredUnit } from "./hre-battle-points"

type Input = Parameters<typeof hreBattlePoints>[0]

const scoring: Input["scoring"] = {
  perEnergy: 3,
  perSkull: 1,
  perSkullLightning: 1,
  enemyPowerTable: [5000, 25_000, 50_000, 100_000, 250_000],
}
const unit = (id: string, faction: string, power: number): PoweredUnit => ({
  id: unitIdSchema.parse(id),
  faction,
  power,
})
const battle = (overrides = {}) =>
  ({
    id: "B1",
    campaignGroupId: "campaign1",
    type: "Elite",
    energyCost: 6,
    enemyPower: 10_000,
    slots: 2,
    alliesFactions: ["Necrons"],
    lightningVictoryTurns: 4,
    rarityCap: null,
    ...overrides,
  }) as unknown as Input["battles"][number]
const campaign = (overrides = {}) =>
  ({
    groupId: "campaign1",
    releaseType: "standard",
    coreCharacters: [],
    ...overrides,
  }) as unknown as Input["campaigns"][number]

const scored = (overrides: Partial<Input> = {}) => {
  const { pointsByBattleId, skullsByBattleId } = hreBattlePoints({
    scoring,
    battles: [battle()],
    campaigns: [campaign()],
    rosterAt: () => [
      unit("a", "Necrons", 6000),
      unit("b", "Necrons", 4000),
      unit("c", "Necrons", 2000),
      unit("d", "Orks", 90_000),
    ],
    borrowedPower: () => null,
    missedLightning: new Set(),
    ...overrides,
  })
  return {
    points: pointsByBattleId.get("B1"),
    skulls: skullsByBattleId.get("B1"),
  }
}

describe("hreBattlePoints", () => {
  it("compares the enemies with the strongest allies the battle allows", () => {
    // 10,000 of the best two Necrons' 10,000 is 100%: 3 skulls. 18 + 3 + 3 + 1 for power.
    expect(scored()).toEqual({ skulls: 3, points: 25 })
  })

  it("leaves the Lightning Victory out where it is missed or can't be won", () => {
    expect(scored({ missedLightning: new Set(["B1"]) }).points).toBe(22)
    expect(
      scored({ battles: [battle({ lightningVictoryTurns: null })] }).points
    ).toBe(22)
  })

  it("doesn't count the characters the campaign asks for", () => {
    const campaigns = [campaign({ coreCharacters: ["c"] })]
    expect(scored({ campaigns })).toEqual({ skulls: 3, points: 25 })
  })

  it("lends the campaign's characters at the cap in a campaign event's Standard battles", () => {
    const event = {
      campaigns: [campaign({ releaseType: "event", coreCharacters: ["new"] })],
      borrowedPower: () => 20_000,
    }
    const standard = battle({ type: "Standard", rarityCap: "Rare" })
    // 20,000 + 6,000: 38%, 1 skull.
    expect(scored({ ...event, battles: [standard] }).skulls).toBe(1)
    // Extremis lends nobody, so the roster fills both slots: 100%.
    const extremis = battle({ type: "Extremis", rarityCap: "Rare" })
    expect(scored({ ...event, battles: [extremis] }).skulls).toBe(3)
  })

  it("counts the roster at the battle's rarity cap", () => {
    const rosterAt: Input["rosterAt"] = (cap) => [
      unit("a", "Necrons", cap === "Rare" ? 5000 : 50_000),
    ]
    expect(scored({ rosterAt }).skulls).toBe(1)
    expect(
      scored({ rosterAt, battles: [battle({ rarityCap: "Rare" })] }).skulls
    ).toBe(4)
  })

  it("leaves out a battle nobody of the roster can fight", () => {
    expect(scored({ rosterAt: () => [unit("d", "Orks", 90_000)] })).toEqual({
      skulls: undefined,
      points: undefined,
    })
  })
})
