import { describe, expect, it } from "vitest"

import { eventMissions } from "@/entities/legendary-event"
import type {
  BattleEnemies,
  LegendaryEventMissionRef,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { fixtureCharacter } from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent, utharEvent } from "@/test/fixtures/legendary-events"

import { missionOrder } from "./mission-order"
import type { MissionOrderInput } from "./mission-order"
import type { PlannedToken } from "./token-plan"
import { required } from "@/shared/lib"
import type { UnitId } from "@workspace/game-domain"

const ref = (index: number): LegendaryEventMissionRef => ({
  track: "regular",
  mission: eventMissions(utharEvent, "regular").find(
    (mission) => mission.index === index
  )!,
})

// Uthar regular: 0 any battle (untracked), 2 "Defeat 75 AdMechs".
const ANY_BATTLE = ref(0)
const ADMECH = ref(2)

const token = (fields: Partial<PlannedToken>): PlannedToken => ({
  laneId: "alpha",
  battleIndex: 0,
  teamId: "melee",
  teamName: "Melee",
  clearedIds: [0],
  points: 100,
  runningPoints: 100,
  maybe: false,
  playableNow: true,
  ...fields,
})

const counts = (admech: number) => ({
  waves: 3,
  enemies: admech + 10,
  health: 0,
  byFaction: new Map([["AdeptusMechanicus", admech]]),
  byTrait: new Map<string, number>(),
})

const enemies: Record<string, BattleEnemies> = {
  "alpha-0": { factions: new Set(["Necrons"]), traits: new Set() },
  "alpha-1": { factions: new Set(["Necrons"]), traits: new Set() },
  "beta-0": {
    factions: new Set(["AdeptusMechanicus"]),
    traits: new Set(),
    counts: counts(40),
  },
  "beta-1": {
    factions: new Set(["AdeptusMechanicus"]),
    traits: new Set(),
    counts: counts(40),
  },
}

const members: readonly LegendaryEventUnit[] = [fixtureCharacter("astarCyrus")]

function input(
  tokens: PlannedToken[],
  open: LegendaryEventMissionRef[],
  sections: MissionOrderInput["sections"] = [
    { run: 1, start: 0, count: tokens.length },
  ]
): MissionOrderInput {
  return {
    tokens,
    sections,
    missionsOf: () => open,
    membersOf: () => members,
    enemiesOf: (laneId, battleIndex) => enemies[`${laneId}-${battleIndex}`],
  }
}

// Points order: Alpha 1, Alpha 2, Beta 1, Beta 2 (running from 1,000 synced points).
const plan = [
  token({ battleIndex: 0, points: 300, runningPoints: 1300 }),
  token({ battleIndex: 1, points: 280, runningPoints: 1580 }),
  token({ laneId: "beta", battleIndex: 0, points: 200, runningPoints: 1780 }),
  token({ laneId: "beta", battleIndex: 1, points: 150, runningPoints: 1930 }),
]

describe("missionOrder", () => {
  it("moves the run's mission battles first, keeping each lane's order and the run's points", () => {
    const result = missionOrder(input(plan, [ADMECH]))

    expect(
      result.tokens.map((entry) => `${entry.laneId}${entry.battleIndex + 1}`)
    ).toEqual(["beta1", "beta2", "alpha1", "alpha2"])
    expect(result.tokens.map((entry) => entry.runningPoints)).toEqual([
      1200, 1350, 1650, 1930,
    ])
    expect(result.steps[0]).toEqual([
      expect.objectContaining({
        total: 40,
        gained: 40,
        needed: 75,
        completes: false,
      }),
    ])
    expect(result.steps[1]).toEqual([
      expect.objectContaining({ total: 75, needed: 75, completes: true }),
    ])
    expect(result.runs).toEqual([
      {
        run: 1,
        missions: [
          { ref: ADMECH, needed: 75, reached: 75, doneAt: 1, estimate: false },
        ],
        untracked: [],
        completed: [],
      },
    ])
  })

  it("counts only the current mission: an any-battle mission first finishes with one token", () => {
    // Missions finish in order: "any battle" is current, so the AdMech battles wait one token.
    const result = missionOrder(input(plan, [ANY_BATTLE, ADMECH]))

    expect(
      result.tokens.map((entry) => `${entry.laneId}${entry.battleIndex + 1}`)
    ).toEqual(["alpha1", "beta1", "beta2", "alpha2"])
    expect(result.tokens.map((entry) => entry.runningPoints)).toEqual([
      1300, 1500, 1650, 1930,
    ])
    expect(result.runs[0]).toMatchObject({
      missions: [{ ref: ADMECH, reached: 75, doneAt: 2 }],
      untracked: [ANY_BATTLE],
    })
  })

  it("keeps points order when no open mission tells the tokens apart", () => {
    const result = missionOrder(input(plan, [ANY_BATTLE]))

    expect(result.tokens).toEqual(plan)
    expect(result.runs[0]!.missions).toEqual([])
  })

  it("reorders only inside each run and reports a run that never finishes a mission", () => {
    const result = missionOrder(
      input(
        plan,
        [ADMECH],
        [
          { run: 1, start: 0, count: 3 },
          { run: 2, start: 3, count: 1 },
        ]
      )
    )

    expect(
      result.tokens.map((entry) => `${entry.laneId}${entry.battleIndex + 1}`)
    ).toEqual(["beta1", "alpha1", "alpha2", "beta2"])
    expect(result.runs.map((entry) => entry.missions[0])).toEqual([
      expect.objectContaining({ reached: 40, doneAt: null }),
      expect.objectContaining({ reached: 40, doneAt: null }),
    ])
  })

  it("keeps each run's supply slots in order", () => {
    const slotted = plan.map((entry, slot) => ({ ...entry, slot }))
    const result = missionOrder(input(slotted, [ADMECH]))

    expect(result.tokens.map((entry) => entry.slot)).toEqual([0, 1, 2, 3])
  })
})

// Lysander regular 5: "Use 20 abilities with Xenos" (one per Xenos member per battle).
const XENOS: LegendaryEventMissionRef = {
  track: "regular",
  mission: required(
    eventMissions(lysanderEvent, "regular").find(
      (mission) => mission.index === 5
    ),
    "Lysander regular 5"
  ),
}
const XENOS_IDS = [
  "eldarAutarch",
  "eldarFarseer",
  "eldarJainZar",
  "eldarRanger",
]
const CHAOS_IDS = ["blackAbaddon", "blackHaarken", "blackObliterator"]
const unitsOf = (ids: readonly string[]) => ids.map(fixtureCharacter)
const laneTeams: Record<string, readonly LegendaryEventUnit[]> = {
  // Two Xenos, three Chaos.
  psychic: unitsOf([...XENOS_IDS.slice(0, 2), ...CHAOS_IDS]),
  // Four Xenos, one Chaos.
  physical: unitsOf([...XENOS_IDS, "blackAbaddon"]),
}
const beta = (teamId: string, battleIndex: number) =>
  token({
    laneId: "beta",
    teamId,
    teamName: teamId,
    battleIndex,
    playableNow: battleIndex === 0,
  })
const lane = (tokens: PlannedToken[], extra: Partial<MissionOrderInput> = {}) =>
  missionOrder({
    ...input(tokens, [XENOS]),
    membersOf: (teamId) => laneTeams[teamId] ?? [],
    ...extra,
  })
const orderOf = (result: ReturnType<typeof missionOrder>) =>
  result.tokens.map((entry) => `${entry.teamId}${entry.battleIndex + 1}`)

describe("missionOrder with several teams on a lane", () => {
  it("plays the team that moves the mission most first, though the points plan has the other first", () => {
    // Points order: Psychic clears each battle first (it earns the defeat-all).
    const result = lane([
      beta("psychic", 0),
      beta("physical", 0),
      beta("psychic", 1),
      beta("physical", 1),
    ])

    expect(orderOf(result)).toEqual([
      "physical1",
      "physical2",
      "psychic1",
      "psychic2",
    ])
    expect(result.steps[0]).toEqual([
      expect.objectContaining({ gained: 4, total: 4, needed: 20 }),
    ])
  })

  it("plays the battle that opens a mission team's battle first", () => {
    // Physical only plays battle 2, which opens once battle 1 is won.
    const result = lane([
      beta("psychic", 0),
      beta("psychic", 1),
      beta("physical", 1),
    ])

    expect(orderOf(result)).toEqual(["psychic1", "physical2", "psychic2"])
  })

  it("plays a swapped lineup when it moves the current mission further", () => {
    const swapped = unitsOf([...XENOS_IDS, "genesMagus"])
    const result = lane([beta("psychic", 0), beta("physical", 0)], {
      variantsOf: (entry) =>
        entry.teamId === "psychic"
          ? [
              {
                target: XENOS,
                members: swapped,
                swaps: [
                  { out: "blackAbaddon", in: "eldarJainZar" },
                  { out: "blackHaarken", in: "eldarRanger" },
                  { out: "blackObliterator", in: "genesMagus" },
                ],
              },
            ]
          : [],
    })

    // Five Xenos beat four: Psychic's swapped lineup goes first.
    expect(orderOf(result)).toEqual(["psychic1", "physical1"])
    expect(result.tokens[0]?.lineupSwaps).toHaveLength(3)
    expect(result.tokens[1]?.lineupSwaps).toBeUndefined()
    expect(result.steps[0]).toEqual([
      expect.objectContaining({ gained: 5, total: 5 }),
    ])
  })

  it("plays the team's own lineup when no open mission needs a swap", () => {
    const result = lane([beta("psychic", 0)], {
      missionsOf: () => [ANY_BATTLE],
      variantsOf: () => [
        { target: XENOS, members: unitsOf(XENOS_IDS), swaps: [] },
      ],
    })

    expect(result.tokens[0]?.lineupSwaps).toBeUndefined()
  })
})

// Uthar regular 8: "Defeat 15 waves…, Deal 25k Psychic damage" (both count).
const PSYCHIC_DAMAGE = ref(8)
const dealer = (id: string, damage: string): LegendaryEventUnit => ({
  ...fixtureCharacter("astarCyrus"),
  id: id as UnitId,
  meleeDamage: damage,
  rangedDamage: null,
  activeAbilityDamage: [],
  passiveAbilityDamage: [],
})
const psyker = dealer("psyker", "Psychic")
const brawler = (n: number) => dealer(`brawler${n}`, "Physical")
const damageTeams: Record<string, readonly LegendaryEventUnit[]> = {
  // Half its damage is Psychic.
  half: [psyker, brawler(1)],
  // A quarter.
  quarter: [psyker, brawler(1), brawler(2), brawler(3)],
  none: [brawler(1)],
}
const battleOf = (health: number): BattleEnemies => ({
  factions: new Set(),
  traits: new Set(),
  counts: {
    waves: 6,
    enemies: 10,
    health,
    byFaction: new Map(),
    byTrait: new Map(),
  },
})
const damageOrder = (tokens: PlannedToken[], health: number) =>
  missionOrder({
    ...input(tokens, [PSYCHIC_DAMAGE]),
    membersOf: (teamId) => damageTeams[teamId] ?? [],
    enemiesOf: () => battleOf(health),
  })

describe("missionOrder on a damage mission", () => {
  it("reads the mission as damage and waves", () => {
    expect(PSYCHIC_DAMAGE.mission).toMatchObject({
      kind: "damageType",
      count: 15,
      damageType: "Psychic",
    })
  })

  it("counts the team's share of the enemies' health, and finishes once 15 waves are defeated too", () => {
    // 1,000,000 health: the first battle deals the 25,000 damage; the waves need three battles.
    const result = damageOrder(
      [
        beta("half", 0),
        token({ laneId: "beta", teamId: "half", battleIndex: 1 }),
        token({ laneId: "beta", teamId: "half", battleIndex: 2 }),
      ],
      1_000_000
    )

    expect(result.steps.map((steps) => steps[0])).toEqual([
      expect.objectContaining({
        total: 25_000,
        gained: 25_000,
        needed: 25_000,
        completes: false,
        estimate: true,
        waves: { total: 6, needed: 15, gained: 6 },
      }),
      expect.objectContaining({
        total: 25_000,
        gained: 0,
        completes: false,
        waves: { total: 12, needed: 15, gained: 6 },
      }),
      expect.objectContaining({
        completes: true,
        waves: { total: 15, needed: 15, gained: 3 },
      }),
    ])
    expect(result.runs[0]?.missions).toEqual([
      expect.objectContaining({
        needed: 25_000,
        reached: 25_000,
        waves: { total: 15, needed: 15 },
        doneAt: 2,
      }),
    ])
  })

  it("plays the team dealing more of the damage type first", () => {
    // 20,000 health: half Psychic deals 10,000 a battle, a quarter 5,000.
    const result = damageOrder([beta("quarter", 0), beta("half", 0)], 20_000)

    expect(orderOf(result)).toEqual(["half1", "quarter1"])
    expect(result.steps[0]).toEqual([
      expect.objectContaining({ gained: 10_000 }),
    ])
    expect(result.steps[1]).toEqual([
      expect.objectContaining({ gained: 5000, total: 15_000 }),
    ])
  })

  it("plays the team dealing more damage first when the waves hold both back", () => {
    // 40,000 health: half Psychic deals 20,000 and a quarter 10,000, both at least the waves'
    // share (6 of 15), so the waves bound both; the half-Psychic team still deals more.
    const result = damageOrder([beta("quarter", 0), beta("half", 0)], 40_000)

    expect(orderOf(result)).toEqual(["half1", "quarter1"])
  })

  it("counts the waves of a team without the damage type", () => {
    const result = damageOrder([beta("none", 0)], 20_000)

    expect(result.steps[0]).toEqual([
      expect.objectContaining({
        gained: 0,
        total: 0,
        waves: { total: 6, needed: 15, gained: 6 },
      }),
    ])
  })
})
