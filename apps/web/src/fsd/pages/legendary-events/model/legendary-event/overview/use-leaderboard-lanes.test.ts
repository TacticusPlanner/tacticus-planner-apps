// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { startTransition } from "react"
import { afterEach, describe, expect, it } from "vitest"

import { useLeaderboardLanes } from "./use-leaderboard-lanes"

afterEach(() => {
  localStorage.clear()
})

describe("useLeaderboardLanes", () => {
  it("shows every lane until one is hidden", () => {
    const { result } = renderHook(() => useLeaderboardLanes())

    act(() => result.current.onToggle("beta", false))

    expect(result.current.laneIds).toEqual(["alpha", "gamma"])
  })

  it("keeps both of two toggles made before the first one renders", () => {
    const { result } = renderHook(() => useLeaderboardLanes())

    act(() => {
      // One render's handler for both taps, as when the first tap's transition is still pending.
      const { onToggle } = result.current
      startTransition(() => onToggle("beta", false))
      startTransition(() => onToggle("gamma", false))
    })

    expect(result.current.laneIds).toEqual(["alpha"])
  })

  it("keeps the last lane", () => {
    const { result } = renderHook(() => useLeaderboardLanes())

    act(() => result.current.onToggle("beta", false))
    act(() => result.current.onToggle("gamma", false))
    act(() => result.current.onToggle("alpha", false))

    expect(result.current.laneIds).toEqual(["alpha"])
  })
})
