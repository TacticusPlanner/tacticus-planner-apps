import { describe, expect, it } from "vitest"
import { campaignIdSchema } from "@workspace/game-domain"

import {
  lastDailyResetAt,
  todaysBattleAttempts,
} from "./todays-battle-attempts"

const attempt = {
  tacticusCampaignId: campaignIdSchema.parse("campaign1"),
  type: "Standard",
  battleIndex: 2,
  attemptsLeft: 1,
  attemptsUsed: 2,
}

const liveProgress = (battleAttemptsStale?: boolean) => ({
  battleAttempts: [attempt],
  battleAttemptsStale,
  activeCampaignEventId: null,
  gameModeTokens: {
    arena: null,
    guildRaid: null,
    onslaught: null,
    salvageRun: null,
  },
})

const NOW = Date.parse("2026-11-21T00:30:00Z")
const RESET = lastDailyResetAt(NOW)

describe("lastDailyResetAt", () => {
  it("is midnight UTC of the current UTC day", () => {
    expect(RESET).toBe(Date.parse("2026-11-21T00:00:00Z"))
    expect(lastDailyResetAt(Date.parse("2026-11-21T23:59:59Z"))).toBe(
      Date.parse("2026-11-21T00:00:00Z")
    )
  })
})

describe("todaysBattleAttempts", () => {
  it("keeps attempts synced since today's reset", () => {
    expect(
      todaysBattleAttempts(liveProgress(false), "2026-11-21T00:10:00Z", RESET)
    ).toEqual([attempt])
  })

  it("drops attempts the sync flagged as a previous day's", () => {
    expect(
      todaysBattleAttempts(liveProgress(true), "2026-11-21T00:10:00Z", RESET)
    ).toEqual([])
  })

  it("drops attempts whose last sync was before today's reset", () => {
    expect(
      todaysBattleAttempts(liveProgress(), "2026-11-20T23:45:00Z", RESET)
    ).toEqual([])
  })

  it("keeps unflagged attempts when the sync time is unknown", () => {
    expect(todaysBattleAttempts(liveProgress(), null, RESET)).toEqual([attempt])
  })

  it("has no attempts before the first sync", () => {
    expect(todaysBattleAttempts(null, null, RESET)).toEqual([])
    expect(todaysBattleAttempts(undefined, null, RESET)).toEqual([])
  })
})
