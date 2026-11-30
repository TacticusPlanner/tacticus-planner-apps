import { act, renderHook } from "@testing-library/react"
import { startTransition } from "react"
import { beforeEach, describe, expect, it } from "vitest"

import { useLaneSelection } from "./use-lane-selection"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

describe("useLaneSelection", () => {
  beforeEach(() => localStorage.clear())

  it("shows the first selected lane on mobile until one is picked", () => {
    writePreference(
      storedPreference("legendaryEvents", "eventBoardLanes"),
      "beta,gamma"
    )
    const { result } = renderHook(() => useLaneSelection(true))
    expect(result.current.shown).toEqual(["beta"])
  })

  it("keeps the desktop selection when a lane is picked on mobile", () => {
    const mobile = renderHook(() => useLaneSelection(true))
    act(() => mobile.result.current.onPick("gamma"))
    expect(mobile.result.current.shown).toEqual(["gamma"])

    const desktop = renderHook(() => useLaneSelection(false))
    expect(desktop.result.current.shown).toEqual(["alpha", "beta", "gamma"])
  })

  it("reveals a lane on mobile by picking it", () => {
    const { result } = renderHook(() => useLaneSelection(true))
    act(() => result.current.reveal("beta"))
    expect(result.current.shown).toEqual(["beta"])
    expect(
      readPreference(storedPreference("legendaryEvents", "eventBoardLanes"))
    ).toBeUndefined()
  })

  it("remembers the picked mobile lane after a remount", () => {
    const first = renderHook(() => useLaneSelection(true))
    act(() => first.result.current.onPick("gamma"))
    first.unmount()
    expect(
      readPreference(storedPreference("legendaryEvents", "mobileLane"))
    ).toBe("gamma")

    const second = renderHook(() => useLaneSelection(true))
    expect(second.result.current.shown).toEqual(["gamma"])
  })

  it("keeps both of two desktop toggles made before the first one renders", () => {
    const { result } = renderHook(() => useLaneSelection(false))

    act(() => {
      // One render's handler for both taps, as when the first tap's transition is still pending.
      const { onToggle } = result.current
      startTransition(() => onToggle("beta", false))
      startTransition(() => onToggle("gamma", false))
      // The last lane stays, though this render's selection still shows three.
      startTransition(() => onToggle("alpha", false))
    })

    expect(result.current.shown).toEqual(["alpha"])
    expect(
      readPreference(storedPreference("legendaryEvents", "eventBoardLanes"))
    ).toBe("alpha")
  })

  it("reveals a lane hidden by a toggle that has not rendered yet", () => {
    const { result } = renderHook(() => useLaneSelection(false))

    act(() => {
      const { onToggle, reveal } = result.current
      startTransition(() => onToggle("beta", false))
      reveal("beta")
    })

    expect(result.current.shown).toEqual(["alpha", "beta", "gamma"])
  })

  it("reveals a lane on mobile though a pick has not rendered yet", () => {
    const { result } = renderHook(() => useLaneSelection(true))

    act(() => {
      const { onPick, reveal } = result.current
      startTransition(() => onPick("gamma"))
      reveal("alpha")
    })

    expect(result.current.shown).toEqual(["alpha"])
  })
})
