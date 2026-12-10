// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { readPreference, writePreference } from "@/shared/lib"

import { SECTION_MENU, useDesktopMenuState } from "./use-desktop-menu-state"

describe("useDesktopMenuState", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.cookie = "sidebar_state=; path=/; max-age=0"
    window.localStorage.clear()
  })

  it("starts with an expanded section menu on a new device", () => {
    const { result } = renderHook(() => useDesktopMenuState())

    expect(result.current.sectionExpanded).toBe(true)
  })

  it("keeps the choice across re-renders", () => {
    const { result, rerender } = renderHook(() => useDesktopMenuState())

    act(() => result.current.setSectionExpanded(false))
    rerender()
    expect(result.current.sectionExpanded).toBe(false)
  })

  it("remembers the choice on the device, so a reload restores it", () => {
    const first = renderHook(() => useDesktopMenuState())
    act(() => first.result.current.setSectionExpanded(false))
    first.unmount()

    const { result } = renderHook(() => useDesktopMenuState())

    expect(readPreference(SECTION_MENU)).toBe("collapsed")
    expect(result.current.sectionExpanded).toBe(false)
  })

  it("never restores from the sidebar's own cookie or an unknown stored value", () => {
    document.cookie = "sidebar_state=false; path=/"
    writePreference(SECTION_MENU, "wide")

    const { result } = renderHook(() => useDesktopMenuState())

    expect(result.current.sectionExpanded).toBe(true)
  })

  it("falls back to the default and still toggles when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked")
    })

    const { result } = renderHook(() => useDesktopMenuState())
    expect(result.current.sectionExpanded).toBe(true)

    act(() => result.current.setSectionExpanded(false))
    expect(result.current.sectionExpanded).toBe(false)
  })
})
