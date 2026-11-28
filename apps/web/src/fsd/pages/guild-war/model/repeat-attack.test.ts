import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import { EMPTY_ENEMY } from "./enemy-draft"
import { lostAttackToContinue, survivingEnemy } from "./repeat-attack"
import type { GuildWar, GuildWarAttack, GuildWarEnemy } from "./types"

const season = required(guildWarFixture[0], "season A")

const enemy: GuildWarEnemy = {
  characters: [
    { unitId: "ultraCalgar", rarity: "Rare", rank: "Silver1", state: null },
    { unitId: "ultraTitus", rarity: "Rare", rank: "Silver1", state: "killed" },
    {
      unitId: "ultraTigurius",
      rarity: "Rare",
      rank: "Silver1",
      state: "damaged",
    },
  ],
  mow: { unitId: "ultraDreadnought", rarity: "Rare", rank: null, state: null },
  buffIds: ["EnvDefenderHealthBuff2_Global"],
  boardId: "EC1_09",
}

const attack = (overrides: Partial<GuildWarAttack> = {}): GuildWarAttack => ({
  id: "attack-1",
  revision: 1,
  attackedAt: "2026-11-28T10:00:00Z",
  zoneId: "Trenches2",
  slot: 2,
  rarityCap: "Rare",
  characters: [],
  mow: null,
  result: "lost",
  lostUnitIds: [],
  notes: null,
  enemy,
  ...overrides,
})

const war = (attacks: GuildWarAttack[]): GuildWar => ({
  id: "war-1",
  revision: 1,
  seasonId: "guildWarSeasonA",
  battlefieldLevel: 1,
  startedAt: "2026-11-27T10:00:00Z",
  endedAt: null,
  tokensUsed: attacks.length,
  deployedUnitIds: [],
  attacks,
})

describe("survivingEnemy", () => {
  it("leaves out the killed characters and clears the survivors' outcome", () => {
    expect(survivingEnemy(attack())).toEqual({
      characters: [
        { unitId: "ultraCalgar", rarity: "Rare", rank: "Silver1", state: null },
        {
          unitId: "ultraTigurius",
          rarity: "Rare",
          rank: "Silver1",
          state: null,
        },
      ],
      mow: enemy.mow,
      buffIds: ["EnvDefenderHealthBuff2_Global"],
      boardId: "EC1_09",
    })
  })

  it("is empty when the attack noted no enemy", () => {
    expect(survivingEnemy(attack({ enemy: null }))).toBe(EMPTY_ENEMY)
  })
})

describe("lostAttackToContinue", () => {
  it("offers the latest attack when it was lost at the same zone kind and rarity", () => {
    const lost = attack()
    expect(lostAttackToContinue(war([lost]), season, "Trenches1", "Rare")).toBe(
      lost
    )
  })

  it("offers nothing after a win, at another rarity or zone, or without enemy details", () => {
    expect(
      lostAttackToContinue(
        war([attack({ result: "won" })]),
        season,
        "Trenches1",
        "Rare"
      )
    ).toBeUndefined()
    expect(
      lostAttackToContinue(war([attack()]), season, "Trenches1", "Epic")
    ).toBeUndefined()
    expect(
      lostAttackToContinue(war([attack()]), season, "Armoury", "Rare")
    ).toBeUndefined()
    expect(
      lostAttackToContinue(
        war([attack({ enemy: null })]),
        season,
        "Trenches1",
        "Rare"
      )
    ).toBeUndefined()
    expect(lostAttackToContinue(null, season, "Trenches1", "Rare")).toBe(
      undefined
    )
  })
})
