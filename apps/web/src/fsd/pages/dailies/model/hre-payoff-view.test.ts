import { describe, expect, it } from "vitest"

import { chainNextMission, nextCrate, payoffEndPoints } from "./hre-payoff-view"

const event = {
  startUtc: "2026-12-27T00:00:00Z",
  endUtc: "2027-01-10T00:00:00Z",
}
const DAY = 86_400_000

describe("payoffEndPoints", () => {
  it("stretches a running event's points to its 14 days", () => {
    const nowMs = Date.parse(event.startUtc) + 3.5 * DAY
    expect(
      payoffEndPoints({ ...event, points: 4000, running: true, nowMs })
    ).toEqual({ points: 14_000, projected: true })
  })

  it("takes planned points as they are, and 0 when none are entered", () => {
    const nowMs = Date.parse(event.startUtc) - DAY
    expect(
      payoffEndPoints({ ...event, points: 50_000, running: false, nowMs })
    ).toEqual({ points: 50_000, projected: false })
    expect(
      payoffEndPoints({ ...event, points: null, running: true, nowMs })
    ).toEqual({ points: 0, projected: false })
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
