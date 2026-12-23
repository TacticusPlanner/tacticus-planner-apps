import { describe, expect, it } from "vitest"

import {
  chainNextMission,
  finishedMissionsOnly,
  nextCrate,
  parseWhole,
  payoffEndPoints,
  playableChains,
  earnablePoints,
  targetPlan,
} from "./hre-payoff-view"

const event = {
  startUtc: "2026-12-27T00:00:00Z",
  endUtc: "2027-01-10T00:00:00Z",
}
const DAY = 86_400_000

describe("payoffEndPoints", () => {
  const startMs = Date.parse(event.startUtc)
  const input = {
    ...event,
    points: 4000,
    pointsAt: startMs + 3.5 * DAY,
    target: null,
    tierPoints: null,
    status: "running",
    nowMs: startMs + 3.5 * DAY,
  } as const

  it("stretches the points to 14 days at the pace they were entered", () => {
    const paced = { points: 14_000, basis: "pace" }
    expect(payoffEndPoints(input)).toEqual(paced)
    // Five days later the same entry still means the same pace.
    expect(payoffEndPoints({ ...input, nowMs: startMs + 8.5 * DAY })).toEqual(
      paced
    )
    // A save from before entry times counts as entered now.
    expect(payoffEndPoints({ ...input, pointsAt: null })).toEqual(paced)
  })

  it("doesn't set a pace from the first two days", () => {
    const early = { ...input, points: 5000, pointsAt: startMs + 0.5 * DAY }
    expect(payoffEndPoints(early)).toEqual({ points: 5000, basis: "early" })
    expect(payoffEndPoints({ ...early, target: 50_000 })).toEqual({
      points: 50_000,
      basis: "early",
    })
  })

  it("never projects the planned points as points earned", () => {
    expect(payoffEndPoints({ ...input, points: null, target: 9000 })).toEqual({
      points: 9000,
      basis: "plan",
    })
  })

  it("plans an upcoming event with the points typed, else the target's", () => {
    const upcoming = {
      ...input,
      points: null,
      status: "upcoming",
      nowMs: startMs - DAY,
    } as const
    expect(
      payoffEndPoints({ ...upcoming, target: 50_000, tierPoints: 45_000 })
    ).toEqual({ points: 50_000, basis: "plan" })
    expect(payoffEndPoints({ ...upcoming, tierPoints: 45_000 })).toEqual({
      points: 45_000,
      basis: "target",
    })
    expect(payoffEndPoints(upcoming)).toEqual({ points: 0, basis: "none" })
  })

  it("ends a past event at the last points entered, else the plan", () => {
    const past = {
      ...input,
      target: 50_000,
      status: "past",
      nowMs: Date.parse(event.endUtc) + DAY,
    } as const
    expect(payoffEndPoints(past)).toEqual({ points: 4000, basis: "final" })
    expect(payoffEndPoints({ ...past, points: null })).toEqual({
      points: 50_000,
      basis: "plan",
    })
  })
})

describe("targetPlan", () => {
  const upcoming = {
    ...event,
    needed: 45_000,
    points: null,
    status: "upcoming",
    nowMs: Date.parse(event.startUtc) - DAY,
  } as const

  it("spreads the tier's points over the whole event before it starts", () => {
    // 45,000 / 14 = 3,214.3 a day.
    expect(targetPlan(upcoming)).toEqual({
      kind: "perDay",
      left: 45_000,
      days: 14,
      perDay: 3215,
    })
  })

  it("spreads what is left over the days left while it runs", () => {
    const running = {
      ...upcoming,
      status: "running",
      points: 25_000,
      nowMs: Date.parse(event.endUtc) - 4.5 * DAY,
    } as const
    expect(targetPlan(running)).toMatchObject({
      left: 20_000,
      days: 5,
      perDay: 4000,
    })
    expect(targetPlan({ ...running, points: 45_000 }).kind).toBe("reached")
  })

  it("tells a tier out of reach from one that needs no points", () => {
    expect(targetPlan({ ...upcoming, needed: null }).kind).toBe("unreachable")
    expect(targetPlan({ ...upcoming, needed: 0 }).kind).toBe("free")
  })
})

describe("earnablePoints", () => {
  const upcoming = {
    ...event,
    status: "upcoming",
    points: null,
    pointsAt: null,
    energyPerDay: 538,
    savedEnergy: 1000,
    nowMs: Date.parse(event.startUtc) - DAY,
  } as const

  it("counts the whole event and the energy saved before it starts", () => {
    // 14 × 2,502 + 1,000 × 4 = 39,028
    expect(earnablePoints(upcoming)).toMatchObject({
      days: 14,
      saved: 4000,
      left: 39_000,
      end: 39_000,
    })
  })

  const running = {
    ...upcoming,
    status: "running",
    points: 25_050,
    nowMs: Date.parse(event.endUtc) - 1.5 * DAY,
  } as const

  it("adds the part of the days left to the points earned while it runs", () => {
    // 1.5 × 2,502 = 3,753; the saved energy is spent already.
    expect(earnablePoints(running)).toMatchObject({
      days: 2,
      saved: 0,
      left: 3800,
      end: 28_850,
      sinceEntry: false,
    })
    const lastHour = Date.parse(event.endUtc) - DAY / 24
    expect(earnablePoints({ ...running, nowMs: lastHour }).left).toBe(100)
  })

  it("counts from the day the points were entered", () => {
    // 12,500 on day 5 and nothing since: the 9 days after it still count on day 10.
    const startMs = Date.parse(event.startUtc)
    const old = earnablePoints({
      ...running,
      points: 12_500,
      pointsAt: startMs + 5 * DAY,
      nowMs: startMs + 10 * DAY,
    })
    expect(old).toMatchObject({ days: 9, end: 35_000, sinceEntry: true })
  })

  it("has no end total while the points of a running event are unknown", () => {
    const unknown = { ...running, points: null }
    expect(earnablePoints(unknown)).toMatchObject({ saved: 0, end: null })
    // On day 1 the saved energy is still there.
    const dayOne = Date.parse(event.startUtc) + DAY / 2
    expect(earnablePoints({ ...unknown, nowMs: dayOne })).toMatchObject({
      saved: 4000,
      end: null,
    })
  })
})

describe("finishedMissionsOnly", () => {
  const endMs = Date.parse(event.endUtc)
  const chains = { free_chain_1: 3 }

  it("counts only the missions done in the last two days and after", () => {
    const at = (nowMs: number, status: "running" | "past") =>
      finishedMissionsOnly({ ...event, nowMs, status, chains })
    expect(at(endMs - 3 * DAY, "running")).toBeNull()
    expect(at(endMs - 1.5 * DAY, "running")).toBe(chains)
    expect(at(endMs + DAY, "past")).toBe(chains)
  })

  it.each<Record<string, number>>([{}, { free_chain_1: 0 }])(
    "keeps counting every mission when none is tracked: %o",
    (none) => {
      expect(
        finishedMissionsOnly({
          ...event,
          nowMs: endMs - DAY,
          status: "running",
          chains: none,
        })
      ).toBeNull()
    }
  )
})

describe("playableChains", () => {
  const chains = [
    { id: "free_chain_1", premium: false, week: null, missions: [] },
    { id: "premium_chain_week1", premium: true, week: 1, missions: [] },
    { id: "premium_chain_week2", premium: true, week: 2, missions: [] },
  ]
  const ids = (preset: "free" | "light" | "heavy", day: number) =>
    playableChains(chains, preset, {
      startUtc: event.startUtc,
      nowMs: Date.parse(event.startUtc) + day * DAY,
    }).map((chain) => chain.id)

  it("adds the bought premium chains, each from its week on", () => {
    expect(ids("free", 8)).toEqual(["free_chain_1"])
    expect(ids("light", 8)).toEqual(["free_chain_1", "premium_chain_week1"])
    expect(ids("heavy", 3)).toEqual(["free_chain_1", "premium_chain_week1"])
    expect(ids("heavy", 7)).toHaveLength(3)
  })
})

describe("parseWhole", () => {
  it("reads the whole typed value", () => {
    expect(parseWhole("10000")).toBe(10_000)
    expect(parseWhole("1e4")).toBe(10_000)
    expect(parseWhole("0")).toBe(0)
  })

  it("rejects an empty field, fractions and negatives", () => {
    expect(parseWhole("")).toBeNull()
    expect(parseWhole("10.5")).toBeNull()
    expect(parseWhole("-3")).toBeNull()
  })
})

describe("chainNextMission", () => {
  const chain = {
    id: "free_chain_1",
    premium: false,
    week: null,
    missions: [10, 20].map((currency) => ({ currency, tasks: [] })),
  }

  it("names the mission after those done, and null once all are done", () => {
    expect(chainNextMission(chain, 1)).toEqual({
      number: 2,
      mission: { currency: 20, tasks: [] },
    })
    expect(chainNextMission(chain, 2)).toBeNull()
  })
})

describe("nextCrate", () => {
  const chests = [
    { cost: 100, shards: 20 },
    { cost: 200, shards: 30 },
  ]

  it("gives the next crate and the currency still missing for it", () => {
    expect(nextCrate(chests, 1, 150)).toEqual({
      number: 2,
      cost: 200,
      shards: 30,
      missing: 50,
    })
    expect(nextCrate(chests, 0, null)?.missing).toBeNull()
    expect(nextCrate(chests, 0, 500)?.missing).toBe(0)
    expect(nextCrate(chests, 2, 0)).toBeNull()
  })
})
