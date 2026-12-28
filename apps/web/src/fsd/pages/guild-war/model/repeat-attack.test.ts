import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import { EMPTY_ENEMY } from "./enemy-draft"
import {
  lostAttackToContinue,
  newAttackDetails,
  startingHealth,
  survivingEnemy,
} from "./repeat-attack"
import type { GuildWar, GuildWarAttack, GuildWarEnemy } from "./types"

const season = required(guildWarFixture[0], "season A")

const NO_HEALTH = { healthLeft: null, healthMax: null }

const enemy: GuildWarEnemy = {
  characters: [
    {
      unitId: "ultraCalgar",
      rarity: "Rare",
      rank: "Silver1",
      state: null,
      ...NO_HEALTH,
    },
    {
      unitId: "ultraTitus",
      rarity: "Rare",
      rank: "Silver1",
      state: "killed",
      healthLeft: 0,
      healthMax: 1206,
    },
    {
      unitId: "ultraTigurius",
      rarity: "Rare",
      rank: "Silver1",
      state: "damaged",
      healthLeft: 240,
      healthMax: 980,
    },
  ],
  mow: {
    unitId: "ultraDreadnought",
    rarity: "Rare",
    rank: null,
    state: null,
    ...NO_HEALTH,
  },
  buffIds: null,
  buffs: [{ id: "EnvDefenderHealthBuff2_Global", count: 2 }],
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
  source: null,
  enemy,
  previousAttackId: null,
  row: null,
  column: null,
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
  sync: null,
  deployedUnitIds: [],
  attacks,
})

describe("survivingEnemy", () => {
  it("marks the killed characters killed earlier and clears the survivors' outcome, keeping Health and buff counts", () => {
    expect(survivingEnemy(attack())).toEqual({
      characters: [
        {
          unitId: "ultraCalgar",
          rarity: "Rare",
          rank: "Silver1",
          state: null,
          ...NO_HEALTH,
        },
        {
          unitId: "ultraTitus",
          rarity: "Rare",
          rank: "Silver1",
          state: "killedEarlier",
          healthLeft: 0,
          healthMax: 1206,
        },
        {
          unitId: "ultraTigurius",
          rarity: "Rare",
          rank: "Silver1",
          state: null,
          healthLeft: 240,
          healthMax: 980,
        },
      ],
      mow: enemy.mow,
      buffs: [{ id: "EnvDefenderHealthBuff2_Global", count: 2 }],
      boardId: "EC1_09",
    })
  })

  it("reads an older attack's buff ids at a count of 1", () => {
    const older = attack({
      enemy: { ...enemy, buffs: null, buffIds: ["EnvFlakFire_Regional"] },
    })
    expect(survivingEnemy(older).buffs).toEqual([
      { id: "EnvFlakFire_Regional", count: 1 },
    ])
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

describe("newAttackDetails", () => {
  it("links a continued attack to the one it continues", () => {
    expect(newAttackDetails(attack()).previousAttackId).toBe("attack-1")
    expect(newAttackDetails(null).previousAttackId).toBeNull()
  })
})

describe("startingHealth", () => {
  it("is the Health the attack it continues left the unit on", () => {
    const first = attack()
    const second = attack({ id: "attack-2", previousAttackId: "attack-1" })
    expect(startingHealth(second, [first, second], "ultraTigurius")).toEqual({
      left: 240,
      max: 980,
    })
    expect(startingHealth(second, [first, second], "ultraCalgar")).toBeNull()
    expect(startingHealth(first, [first, second], "ultraTigurius")).toBeNull()
  })
})
