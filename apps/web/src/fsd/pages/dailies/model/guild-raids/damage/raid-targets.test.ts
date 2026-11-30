import { describe, expect, it } from "vitest"

import type { RaidBoss } from "@/entities/raid-boss"
import type { GuildRaidModifierStatus } from "@/entities/guild-raid-status"

import { buildRaidTargets } from "./raid-targets"

function step(fixedArmor: number, block?: [number, number]) {
  return {
    health: 1,
    damage: 1,
    fixedArmor,
    rank: 0,
    starLevel: 0,
    baseRarity: "Mythic",
    progressionIndex: 19,
    abilityLevel: 1,
    ...(block ? { blockChance: block[0], blockDamage: block[1] } : {}),
  }
}

function unit(
  unitSetId: string,
  kind: "boss" | "prime",
  steps: ReturnType<typeof step>[]
): RaidBoss {
  return {
    unitSetId,
    kind,
    isPrimarch: false,
    factionId: "Tau",
    movement: 3,
    statProgression: steps,
  }
}

function modifier(
  overrides: Partial<GuildRaidModifierStatus>
): GuildRaidModifierStatus {
  return {
    modifierId: "m",
    type: "bossStatPctDecrease",
    target: "fixedArmor",
    subtarget: null,
    amount: 20,
    activationRemainingHp: 0,
    active: true,
    ...overrides,
  }
}

const riptide = unit("GuildBoss11Boss1TauRiptide", "boss", [
  step(4000, [10, 1000]),
  step(5213, [15, 1530]),
])
const prime = unit("GuildBoss11Minion1", "prime", [step(900), step(1200)])

describe("buildRaidTargets", () => {
  it("reads the boss and each prime at their live 1-based step", () => {
    const targets = buildRaidTargets({
      season: {
        boss: { unitSetId: riptide.unitSetId, progressionIndex: 2 },
        primes: [
          {
            encounterIndex: 1,
            unitSetId: prime.unitSetId,
            progressionIndex: 1,
            modifiers: [],
          },
          {
            encounterIndex: 2,
            unitSetId: prime.unitSetId,
            progressionIndex: 2,
            modifiers: [],
          },
        ],
      },
      bosses: [riptide],
      primes: [prime],
    })

    expect(targets).toEqual([
      {
        key: "boss",
        kind: "boss",
        unitSetId: riptide.unitSetId,
        defence: { armour: 5213, blockChance: 15, blockDamage: 1530 },
      },
      {
        key: "prime-1",
        kind: "prime",
        unitSetId: prime.unitSetId,
        defence: { armour: 900, blockChance: 0, blockDamage: 0 },
      },
      {
        key: "prime-2",
        kind: "prime",
        unitSetId: prime.unitSetId,
        defence: { armour: 1200, blockChance: 0, blockDamage: 0 },
      },
    ])
  })

  it("lowers the boss's armour and block by the primes' active modifiers only", () => {
    const [boss] = buildRaidTargets({
      season: {
        boss: { unitSetId: riptide.unitSetId, progressionIndex: 99 },
        primes: [
          {
            encounterIndex: 1,
            unitSetId: "unknownPrime",
            progressionIndex: 1,
            modifiers: [
              modifier({}),
              modifier({ amount: 50, active: false }),
              modifier({
                type: "bossStatDecrease",
                target: "blockChance",
                amount: 5,
              }),
            ],
          },
        ],
      },
      bosses: [riptide],
      primes: [prime],
    })

    expect(boss).toEqual({
      key: "boss",
      kind: "boss",
      unitSetId: riptide.unitSetId,
      // Clamped to the last step, then −20% armour and −5 block chance.
      defence: { armour: 4170, blockChance: 10, blockDamage: 1530 },
      baseArmour: 5213,
    })
  })

  it("leaves out units the catalog doesn't know", () => {
    expect(
      buildRaidTargets({
        season: {
          boss: { unitSetId: "newBoss", progressionIndex: 1 },
          primes: [],
        },
        bosses: [riptide],
        primes: [],
      })
    ).toEqual([])
  })
})
