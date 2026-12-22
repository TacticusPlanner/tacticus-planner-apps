import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"

import { PlayerDataContext } from "@/shared/player-data-status"
import type { PlayerDataContextValue } from "@/shared/player-data-status"
import { act, renderHook, waitFor } from "@/test/render"
import { seedPlayerData } from "@/test/seed"

import { useEligibleCampaignBattles } from "./use-eligible-campaign-battles"

const getSettings = vi.hoisted(() => vi.fn())
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.path === "/api/v1/settings"
        ? getSettings()
        : { battles: [], progress: [], revision: 1 }
    ),
  }
})

const battle = (id: string, battleIndex: number) =>
  ({
    id,
    campaignGroupId: "elite2",
    type: "Elite",
    challenge: false,
    nodeNumber: battleIndex + 1,
    battleIndex,
  }) as unknown as CampaignBattleStorageModel

const battles = [battle("FoCE1", 0), battle("FoCE2", 1), battle("FoCE3", 2)]

function renderEligible() {
  return renderHook(() => useEligibleCampaignBattles(battles, []))
}

beforeEach(async () => {
  await seedPlayerData({
    "live-progress": { battleAttempts: [], activeCampaignEventId: null },
    "campaign-events-progress": [],
    // FoCE2 is the frontier: reached, never beaten.
    "campaign-progress": [
      {
        tacticusCampaignId: "elite2",
        type: "Elite",
        highestCompletedBattleIndex: 1,
      },
    ],
  })
})

describe("useEligibleCampaignBattles", () => {
  it("offers the frontier as a manual battle", async () => {
    const { result } = renderEligible()

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.availableBattles.map(({ id }) => id)).toEqual([
      "FoCE1",
      "FoCE2",
    ])
    expect([...result.current.manualBattleIds]).toEqual(["FoCE2"])
  })
})

describe("useEligibleCampaignBattles farmable battles", () => {
  const settings = (preferences: string[]) => ({
    dailyEnergy: 288,
    xpBookRarity: "Legendary",
    preferences,
    revision: 1,
  })
  const renderSignedIn = () =>
    renderHook(() => useEligibleCampaignBattles(battles, []), {
      auth: { authenticated: true },
    })
  const farmable = (
    result: ReturnType<typeof renderSignedIn>["result"]
  ): [string, boolean | undefined][] =>
    result.current.farmableBattles.map(({ id, manual }) => [id, manual])

  it("marks the manual battle while Raidable only is off", async () => {
    getSettings.mockResolvedValue(settings([]))
    const { result } = renderSignedIn()
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(farmable(result)).toEqual([
      ["FoCE1", undefined],
      ["FoCE2", true],
    ])
  })

  it("leaves it out while Raidable only is on, but still lists it as reached", async () => {
    getSettings.mockResolvedValue(settings(["PlanRaidableOnly"]))
    const { result } = renderSignedIn()
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(farmable(result)).toEqual([["FoCE1", undefined]])
    expect(result.current.availableBattles).toHaveLength(2)
    expect([...result.current.manualBattleIds]).toEqual(["FoCE2"])
  })

  it("is not ready until the settings arrive", async () => {
    let arrive: (value: unknown) => void = () => {}
    getSettings.mockReturnValue(
      new Promise((resolve) => {
        arrive = resolve
      })
    )
    const { result } = renderSignedIn()
    await waitFor(() => expect(result.current.availableBattles).toHaveLength(2))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(result.current.ready).toBe(false)
    arrive(settings(["PlanRaidableOnly"]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(farmable(result)).toEqual([["FoCE1", undefined]])
  })

  it("plans as if off when the settings can't be read", async () => {
    getSettings.mockRejectedValue(new Error("boom"))
    const { result } = renderSignedIn()
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(farmable(result)).toHaveLength(2)
  })
})

describe("useEligibleCampaignBattles across the daily reset", () => {
  const attempt = {
    tacticusCampaignId: "elite2",
    type: "Elite",
    battleIndex: 1,
    attemptsLeft: 1,
    attemptsUsed: 2,
  }
  // Synced late on Dec 3 (UTC), so these attempts are Dec 3's.
  const status = {
    lastSyncedAt: "2026-12-03T23:00:00Z",
  } as PlayerDataContextValue
  let hidden = false

  const setHidden = (next: boolean) => {
    hidden = next
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
  }

  function renderSynced() {
    return renderHook(() => useEligibleCampaignBattles(battles, []), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PlayerDataContext.Provider value={status}>
          {children}
        </PlayerDataContext.Provider>
      ),
    })
  }

  beforeEach(async () => {
    hidden = false
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
      hidden ? "hidden" : "visible"
    )
    // Only the clock's interval and Date are faked (IndexedDB needs real timeouts), and they advance
    // with real time too so waitFor's polling still runs.
    vi.useFakeTimers({
      toFake: ["setInterval", "clearInterval", "Date"],
      shouldAdvanceTime: true,
    })
    vi.setSystemTime(new Date("2026-12-03T23:59:30Z"))
    await seedPlayerData({
      "live-progress": {
        battleAttempts: [attempt],
        activeCampaignEventId: null,
      },
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("drops yesterday's attempts on the first minute tick after 00:00 UTC", async () => {
    const { result } = renderSynced()
    await waitFor(() =>
      expect(result.current.todaysBattleAttempts).toEqual([attempt])
    )

    act(() => {
      vi.advanceTimersByTime(60_000)
    })

    expect(result.current.todaysBattleAttempts).toEqual([])
  })

  it("drops them as soon as a tab hidden across the reset is shown again", async () => {
    const { result } = renderSynced()
    await waitFor(() =>
      expect(result.current.todaysBattleAttempts).toEqual([attempt])
    )

    setHidden(true)
    vi.setSystemTime(new Date("2026-12-04T08:00:00Z"))
    expect(result.current.todaysBattleAttempts).toEqual([attempt])

    setHidden(false)
    expect(result.current.todaysBattleAttempts).toEqual([])
  })
})
