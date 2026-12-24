// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { useTransition } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  readPreference,
  storedPreference,
  useStoredFlag,
  useStoredPreference,
  writePreference,
} from "./stored-preference"
import { unsavedPreferences } from "./unsaved-preferences"

const sort = storedPreference("collection", "sort")
const view = storedPreference("collection", "view")
const stored = () => JSON.parse(localStorage.getItem("tp.collection") ?? "null")

const parseSort = (value: unknown) =>
  typeof value === "string" ? value : "name"
const parseList = (value: unknown) => (Array.isArray(value) ? value : [])

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  unsavedPreferences.clear()
})

describe("stored preferences", () => {
  it("keeps the fields of one feature in one record", () => {
    writePreference(sort, "power")
    writePreference(view, "table")

    expect(stored()).toEqual({ sort: "power", view: "table" })
    expect(readPreference(sort)).toBe("power")
  })

  it("removes a field, and the record once it is empty", () => {
    writePreference(sort, "power")
    writePreference(view, "table")

    writePreference(sort, undefined)
    expect(stored()).toEqual({ view: "table" })

    writePreference(view, undefined)
    expect(localStorage.getItem("tp.collection")).toBeNull()
  })

  it("reads an unreadable record as empty", () => {
    localStorage.setItem("tp.collection", "{not json")
    expect(readPreference(sort)).toBeUndefined()

    localStorage.setItem("tp.collection", "[1,2]")
    expect(readPreference(sort)).toBeUndefined()
  })

  it("keeps a refused write for this visit", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError")
    })

    expect(writePreference(sort, "power")).toBe(false)
    expect(readPreference(sort)).toBe("power")
  })
})

describe("useStoredPreference", () => {
  it("updates every mounted reader, including other preferences' records left alone", () => {
    writePreference(view, "table")
    const first = renderHook(() => useStoredPreference(sort, parseSort))
    const second = renderHook(() => useStoredPreference(sort, parseSort))

    act(() => first.result.current[1]("power"))

    expect(second.result.current[0]).toBe("power")
    expect(stored()).toEqual({ view: "table", sort: "power" })
  })

  it("picks up a change made by another tab", () => {
    const { result } = renderHook(() => useStoredPreference(sort, parseSort))

    act(() => {
      localStorage.setItem("tp.collection", JSON.stringify({ sort: "rank" }))
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "tp.collection",
          storageArea: localStorage,
        })
      )
    })

    expect(result.current[0]).toBe("rank")
  })

  it("renders a write made inside a transition as a transition", () => {
    const renders: string[] = []
    const { result } = renderHook(() => {
      const [isPending, start] = useTransition()
      const [value, set] = useStoredPreference(sort, parseSort)
      renders.push(`${isPending ? "pending" : "idle"}:${value}`)
      return { start, set }
    })
    renders.length = 0

    act(() => result.current.start(() => result.current.set("power")))

    // The urgent render keeps the old value while the transition is pending; an external-store
    // read would have shown "power" there (rendered synchronously).
    expect(renders).not.toContain("pending:power")
    expect(renders).toContain("pending:name")
    expect(renders.at(-1)).toBe("idle:power")
  })

  it("updates other readers inside the same transition", () => {
    const renders: string[] = []
    const writer = renderHook(() => {
      const [, start] = useTransition()
      const [, set] = useStoredPreference(sort, parseSort)
      return { start, set }
    })
    renderHook(() => {
      const [value] = useStoredPreference(sort, parseSort)
      renders.push(value)
    })
    renders.length = 0

    act(() =>
      writer.result.current.start(() => writer.result.current.set("power"))
    )

    expect(renders).toEqual(["power"])
  })

  it("reads the new preference when the hook is given a different one", () => {
    writePreference(view, "table")
    const { result, rerender } = renderHook(
      ({ preference }) => useStoredPreference(preference, parseSort),
      { initialProps: { preference: sort } }
    )
    expect(result.current[0]).toBe("name")

    rerender({ preference: view })

    expect(result.current[0]).toBe("table")
  })

  it("picks up a write made between rendering and subscribing", () => {
    const { result } = renderHook(() => {
      const value = useStoredPreference(sort, parseSort)
      // Stands in for a write landing after this render but before the subscription.
      if (value[0] === "name")
        localStorage.setItem("tp.collection", '{"sort":"rank"}')
      return value
    })

    expect(result.current[0]).toBe("rank")
  })

  it("keeps the same parsed object until the stored value changes", () => {
    const fields = storedPreference("dailies", "raidsFilters")
    writePreference(fields, ["a"])
    const { result, rerender } = renderHook(() =>
      useStoredPreference(fields, parseList)
    )
    const first = result.current[0]

    rerender()

    expect(result.current[0]).toBe(first)
  })
})

describe("useStoredFlag", () => {
  it("falls back until set, then remembers a boolean", () => {
    const open = storedPreference("legendaryEvents", "tokenPlanOpen")
    const { result } = renderHook(() => useStoredFlag(open, true))
    expect(result.current[0]).toBe(true)

    act(() => result.current[1](false))

    expect(result.current[0]).toBe(false)
    expect(readPreference(open)).toBe(false)
  })
})
