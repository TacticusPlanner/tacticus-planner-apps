import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

import { RaidSortSwitch } from "./raid-sort-switch"

const captureEvent = vi.fn()
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent }),
}))

describe("RaidSortSwitch", () => {
  it("starts on Time to finish", () => {
    render(<RaidSortSwitch />)

    expect(screen.getByRole("radio", { name: "Time to finish" })).toBeChecked()
  })

  it("remembers Rarity on the device and reports the switch once", async () => {
    render(<RaidSortSwitch />)

    await userEvent.click(screen.getByRole("radio", { name: "Rarity" }))

    expect(readPreference(storedPreference("dailies", "raidSort"))).toBe(
      "rarity"
    )
    expect(captureEvent).toHaveBeenCalledExactlyOnceWith({
      type: "daily_raids_sort_changed",
      sort: "rarity",
    })

    await userEvent.click(screen.getByRole("radio", { name: "Rarity" }))
    expect(captureEvent).toHaveBeenCalledTimes(1)
  })

  it("restores the remembered sort, ignoring an unknown stored value", () => {
    writePreference(storedPreference("dailies", "raidSort"), "rarity")
    const { unmount } = render(<RaidSortSwitch />)
    expect(screen.getByRole("radio", { name: "Rarity" })).toBeChecked()
    unmount()

    writePreference(storedPreference("dailies", "raidSort"), "nonsense")
    render(<RaidSortSwitch />)
    expect(screen.getByRole("radio", { name: "Time to finish" })).toBeChecked()
  })
})
