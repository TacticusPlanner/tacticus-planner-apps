import { describe, expect, it } from "vitest"

import {
  chainNextMission,
  nextCrate,
  parseWhole,
  payoffEndPoints,
} from "./hre-payoff-view"

const event = {
  startUtc: "2026-12-27T00:00:00Z",
  endUtc: "2027-01-10T00:00:00Z",
}
const DAY = 86_400_000

describe("payoffEndPoints", () => {
  const running = Date.parse(event.startUtc) + 3.5 * DAY
  const entered = { points: 4000, target: 50_000 }

  it("stretches a running event's points to its 14 days", () => {
    expect(
      payoffEndPoints({
        ...event,
        ...entered,
        status: "running",
        nowMs: running,
      })
    ).toEqual({ points: 14_000, projected: true })
  })

  it("never projects the planned points as points earned", () => {
    expect(
      payoffEndPoints({
        ...event,
        points: null,
        target: 9000,
        status: "running",
        nowMs: Date.parse(event.startUtc) + 0.5 * DAY,
      })
    ).toEqual({ points: 9000, projected: false })
  })

  it("plans an upcoming event with the planned points, 0 when none are entered", () => {
    const nowMs = Date.parse(event.startUtc) - DAY
    expect(
      payoffEndPoints({ ...event, ...entered, status: "upcoming", nowMs })
    ).toEqual({ points: 50_000, projected: false })
    expect(
      payoffEndPoints({
        ...event,
        points: null,
        target: null,
        status: "upcoming",
        nowMs,
      })
    ).toEqual({ points: 0, projected: false })
  })

  it("ends a past event at the last points entered, else the plan", () => {
    const nowMs = Date.parse(event.endUtc) + DAY
    expect(
      payoffEndPoints({ ...event, ...entered, status: "past", nowMs })
    ).toEqual({ points: 4000, projected: false })
    expect(
      payoffEndPoints({
        ...event,
        points: null,
        target: 50_000,
        status: "past",
        nowMs,
      })
    ).toEqual({ points: 50_000, projected: false })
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
