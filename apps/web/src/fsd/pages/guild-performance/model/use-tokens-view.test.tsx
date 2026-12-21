import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PlanningSettings } from "@/entities/planning-setting"

const save = vi.fn<(settings: PlanningSettings) => Promise<PlanningSettings>>()
const reload = vi.fn<() => Promise<PlanningSettings>>()
let settings: PlanningSettings
let read = { loading: false, failed: false }

vi.mock("@/entities/planning-setting", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/planning-setting")>()),
  usePlanningSettings: () => ({ settings, save, reload, ...read }),
}))
const toastError = vi.fn()
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { error: (message: string) => toastError(message) },
}))

import { ApiError } from "@/shared/api"

import { useTokensView } from "./use-tokens-view"

const guild = { fullSpendAt: 26, warnBelow: 23, allowPersonalBands: true }

beforeEach(() => {
  save.mockReset()
  reload.mockReset()
  read = { loading: false, failed: false }
  toastError.mockReset()
  settings = {
    dailyEnergy: 288,
    xpBookRarity: "Legendary",
    preferences: [],
    revision: 4,
    legendaryEventTileHidden: [],
    guildRaidTokens: {
      colourBy: "Thresholds",
      fullSpendAt: null,
      warnBelow: null,
    },
  }
})

describe("useTokensView", () => {
  it("saves a Member's own bands and colours by them", async () => {
    save.mockImplementation((next) =>
      Promise.resolve({ ...next, revision: next.revision + 1 })
    )
    const { result } = renderHook(() => useTokensView(guild))
    expect(result.current.bands).toEqual({
      fullSpendAt: 26,
      warnBelow: 23,
      own: false,
    })

    act(() => result.current.setBands({ fullSpendAt: 27, warnBelow: 23 }))

    expect(result.current.bands).toEqual({
      fullSpendAt: 27,
      warnBelow: 23,
      own: true,
    })
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      revision: 4,
      guildRaidTokens: {
        colourBy: "Thresholds",
        fullSpendAt: 27,
        warnBelow: 23,
      },
    })
  })

  it("sends quick changes one after another, each on the revision the last one returned", async () => {
    save.mockImplementation((next) =>
      Promise.resolve({ ...next, revision: next.revision + 1 })
    )
    const { result } = renderHook(() => useTokensView(guild))

    act(() => result.current.setColourBy("Gradient"))
    act(() => result.current.setBands({ fullSpendAt: 25, warnBelow: 20 }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls.map((call) => call[0].revision)).toEqual([4, 5])
    expect(save.mock.calls[1]?.[0].guildRaidTokens).toEqual({
      colourBy: "Gradient",
      fullSpendAt: 25,
      warnBelow: 20,
    })
  })

  it("ignores stored own bands, and saves none, when the guild doesn't allow them", () => {
    settings.guildRaidTokens = {
      colourBy: "Thresholds",
      fullSpendAt: 27,
      warnBelow: 23,
    }
    const { result } = renderHook(() =>
      useTokensView({ ...guild, allowPersonalBands: false })
    )

    expect(result.current.canSetBands).toBe(false)
    expect(result.current.bands).toEqual({
      fullSpendAt: 26,
      warnBelow: 23,
      own: false,
    })
    act(() => result.current.setBands({ fullSpendAt: 20, warnBelow: 10 }))
    expect(save).not.toHaveBeenCalled()
  })

  it("puts the stored view back with a toast when a save fails", async () => {
    save.mockRejectedValue(new Error("offline"))
    const { result } = renderHook(() => useTokensView(guild))

    act(() => result.current.setColourBy("Gradient"))
    expect(result.current.colourBy).toBe("Gradient")

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.colourBy).toBe("Thresholds"))
  })

  it("keeps a newer change on screen when an older save fails", async () => {
    let failFirst: (error: Error) => void = () => {}
    let finishSecond: (stored: PlanningSettings) => void = () => {}
    save
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            failFirst = reject
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishSecond = resolve
          })
      )
    const { result } = renderHook(() => useTokensView(guild))

    act(() => result.current.setColourBy("Gradient"))
    act(() => result.current.setBands({ fullSpendAt: 25, warnBelow: 20 }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await act(async () => {
      failFirst(new Error("offline"))
    })

    // The second save is still on its way: what it sends stays on screen.
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(result.current.colourBy).toBe("Gradient")
    expect(result.current.bands).toEqual({
      fullSpendAt: 25,
      warnBelow: 20,
      own: true,
    })

    const sent = save.mock.calls[1]![0]
    settings = { ...sent, revision: 5 }
    await act(async () => {
      finishSecond(settings)
    })
    expect(result.current.colourBy).toBe("Gradient")
  })

  it("sends the saves behind a conflict on the revision read again", async () => {
    save
      .mockRejectedValueOnce(
        new ApiError(409, "conflict", { issueCode: "concurrency" })
      )
      .mockImplementation((next) =>
        Promise.resolve({ ...next, revision: next.revision + 1 })
      )
    reload.mockResolvedValue({ ...settings, dailyEnergy: 538, revision: 9 })
    const { result } = renderHook(() => useTokensView(guild))

    act(() => result.current.setColourBy("Gradient"))
    act(() => result.current.setBands({ fullSpendAt: 25, warnBelow: 20 }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(reload).toHaveBeenCalledTimes(1)
    // The other device's change is kept too.
    expect(save.mock.calls[1]?.[0]).toMatchObject({
      revision: 9,
      dailyEnergy: 538,
      guildRaidTokens: { colourBy: "Gradient", fullSpendAt: 25, warnBelow: 20 },
    })
  })

  it.each([
    { loading: true, failed: false },
    { loading: false, failed: true },
  ])(
    "saves nothing over settings it hasn't read ($loading, $failed)",
    (state) => {
      read = state
      const { result } = renderHook(() => useTokensView(guild))

      expect(result.current.ready).toBe(false)
      act(() => result.current.setColourBy("Gradient"))

      expect(save).not.toHaveBeenCalled()
      expect(result.current.colourBy).toBe("Thresholds")
    }
  )

  it("clears the viewer's own bands", async () => {
    settings.guildRaidTokens = {
      colourBy: "Thresholds",
      fullSpendAt: 27,
      warnBelow: 23,
    }
    save.mockImplementation((next) => Promise.resolve(next))
    const { result } = renderHook(() => useTokensView(guild))

    act(() => result.current.clearOwnBands())

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0]?.[0].guildRaidTokens).toEqual({
      colourBy: "Thresholds",
      fullSpendAt: null,
      warnBelow: null,
    })
  })
})
