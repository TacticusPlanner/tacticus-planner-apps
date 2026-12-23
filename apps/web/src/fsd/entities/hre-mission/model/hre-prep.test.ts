import { describe, expect, it } from "vitest"

import {
  bankedEnergy,
  energyForPoints,
  hrePrep,
  pointsForEnergy,
  prepTokens,
} from "./hre-prep"

const HOUR = 3_600_000
const START = "2026-12-27T00:00:00Z"
const eventStartMs = Date.parse(START)

describe("hrePrep", () => {
  const definitions = new Map([
    ["ta-faction-war", { type: "TournamentArena" }],
    ["quest", { type: "QuestEvent" }],
  ])
  const entry = (definitionId: string, startUtc: string, endUtc: string) => ({
    occurrenceId: `${definitionId}-${startUtc}`,
    definitionId,
    startUtc,
    endUtc,
    parameters: {},
  })

  it("opens with the Tournament Arena just before the event", () => {
    const entries = [
      entry("ta-faction-war", "2026-12-09T00:00:00Z", "2026-12-13T00:00:00Z"),
      entry("ta-faction-war", "2026-12-23T00:00:00Z", START),
      entry("quest", "2026-12-24T00:00:00Z", START),
    ]
    expect(hrePrep(entries, definitions, START)).toEqual({
      startMs: Date.parse("2026-12-23T00:00:00Z"),
      arena: true,
    })
  })

  it("opens three days before without one", () => {
    expect(hrePrep([], definitions, START)).toEqual({
      startMs: Date.parse("2026-12-24T00:00:00Z"),
      arena: false,
    })
  })
})

describe("bankedEnergy", () => {
  const input = {
    held: null,
    heldAtMs: null,
    energyCap: 60,
    refillsPerDay: 250,
    nowMs: Date.parse("2026-12-23T10:00:00Z"),
    eventStartMs,
  }

  it("adds each day's refills to a full bar", () => {
    // Dec 23 to 26 is 4 days: 60 + 4 × 250 = 1,060 energy, 3,180 points.
    expect(bankedEnergy(input)).toEqual({ days: 4, energy: 1060 })
    expect(pointsForEnergy(1060)).toBe(3180)
  })

  it("adds the refills after the day the saved energy was entered", () => {
    // 310 on Dec 23 holds that day's refills: 3 days are left, also when read on Dec 26.
    const saved = { ...input, held: 310, heldAtMs: input.nowMs }
    expect(bankedEnergy(saved)).toEqual({ days: 3, energy: 1060 })
    const lastDay = Date.parse("2026-12-26T10:00:00Z")
    expect(bankedEnergy({ ...saved, nowMs: lastDay }).energy).toBe(1060)
    expect(
      bankedEnergy({ ...input, held: 1060, heldAtMs: lastDay, nowMs: lastDay })
    ).toEqual({ days: 0, energy: 1060 })
  })
})

describe("energyForPoints", () => {
  it("rounds to ten, and never to nothing", () => {
    expect(energyForPoints(3215)).toBe(1070)
    expect(energyForPoints(1)).toBe(10)
  })
})

describe("prepTokens", () => {
  // Ten tokens, one every 12 hours: a full bucket takes 5 days.
  const bucket = {
    current: 6,
    max: 10,
    nextTokenInSeconds: 6 * 3600,
    regenDelayInSeconds: 12 * 3600,
  }
  const at = (hoursBefore: number, current = bucket.current) => {
    const nowMs = eventStartMs - hoursBefore * HOUR
    return prepTokens(
      { ...bucket, current },
      { syncedAtMs: nowMs, nowMs, eventStartMs }
    )
  }

  it("tells how many can be spent and still start full", () => {
    // 72 hours: tokens at 6, 18, … 66 hours, six of them: 6 + 6 - 10 = 2.
    expect(at(72)).toMatchObject({ held: 6, spendable: 2, atStart: 10 })
    expect(at(72).freeUntilMs).toBe(eventStartMs - 120 * HOUR)
  })

  it("tells the start when the bucket can't fill up in time", () => {
    expect(at(24)).toMatchObject({ held: 6, spendable: 0, atStart: 8 })
  })

  it("counts a full bucket's next token from the spend", () => {
    expect(at(24, 10)).toMatchObject({ held: 10, spendable: 2, atStart: 10 })
  })

  it("rolls an older sync forward to now", () => {
    const nowMs = eventStartMs - 24 * HOUR
    const rolled = prepTokens(bucket, {
      syncedAtMs: nowMs - 20 * HOUR,
      nowMs,
      eventStartMs,
    })
    // Tokens came 6 and 18 hours after the sync.
    expect(rolled.held).toBe(8)
  })
})
