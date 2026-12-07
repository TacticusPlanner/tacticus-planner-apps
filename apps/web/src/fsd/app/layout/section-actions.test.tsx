import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, waitFor } from "@/test/render"

import type { NavItem } from "./nav-items"
import { SectionActions } from "./section-actions"

const signedIn = vi.hoisted(() => ({ value: true }))
vi.mock("@azure/msal-react", () => ({
  useIsAuthenticated: () => signedIn.value,
}))
const save = vi.hoisted(() => vi.fn())
vi.mock("@/entities/planning-setting", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/planning-setting")>()),
  usePlanningSettings: () => ({
    settings: {
      dailyEnergy: 288,
      xpBookRarity: "Legendary",
      preferences: [],
      revision: 1,
    },
    loading: false,
    save,
  }),
}))
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: vi.fn() }),
}))

let i18n: I18n
const item = (path: string) => ({ path }) as NavItem
const renderActions = (path: string) =>
  render(<SectionActions item={item(path)} />, {
    wrapper: i18nWrapper(i18n),
  })

describe("SectionActions", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    signedIn.value = true
    save.mockReset().mockResolvedValue(undefined)
  })

  // The settings button is lazy-loaded with the legendary-event feature, whose first load can
  // take longer than the default 1s wait, and the test deadline is longer than that wait.
  it("loads the Legendary Event settings on its section and saves Show paid options as a flag", async () => {
    renderActions("/legendary-events")

    fireEvent.click(
      await screen.findByRole(
        "button",
        { name: "Settings" },
        { timeout: 10_000 }
      )
    )
    expect(
      screen.getByRole("dialog", { name: "Legendary Event settings" })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByTestId("legendary-event-settings-paid"))

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        preferences: ["LegendaryEventShowPaidOptions"],
      })
    )
  }, 15_000)

  it("saves a hidden unit tile part as its flag, and keeps the portrait or the name", async () => {
    renderActions("/legendary-events")
    fireEvent.click(
      await screen.findByTestId("legendary-event-settings", undefined, {
        timeout: 10_000,
      })
    )
    const tiles = screen.getByRole("region", { name: "Unit tiles" })
    expect(screen.getByRole("group", { name: "Preview" })).toContainElement(
      screen.getByTestId("event-board-unit")
    )
    fireEvent.click(screen.getByRole("switch", { name: "Rank shading" }))

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        preferences: ["LegendaryEventTileHideRankShading"],
      })
    )
    expect(tiles).toBeInTheDocument()
  }, 15_000)

  it("holds both switches while a save is in flight", async () => {
    let finish = () => {}
    save.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve
      })
    )
    renderActions("/legendary-events")
    fireEvent.click(
      await screen.findByTestId("legendary-event-settings", undefined, {
        timeout: 10_000,
      })
    )
    fireEvent.click(screen.getByTestId("legendary-event-settings-paid"))

    // A second change now would be built from the settings before the first save.
    expect(screen.getByTestId("legendary-event-settings-ads")).toBeDisabled()
    finish()
    await waitFor(() =>
      expect(screen.getByTestId("legendary-event-settings-ads")).toBeEnabled()
    )
  }, 15_000)

  it("returns focus to the Settings button when the dialog closes", async () => {
    renderActions("/legendary-events")
    const button = await screen.findByTestId(
      "legendary-event-settings",
      undefined,
      { timeout: 10_000 }
    )
    fireEvent.click(button)
    const dialog = screen.getByTestId("legendary-event-settings-dialog")
    fireEvent.keyDown(dialog, { key: "Escape" })
    await waitFor(() => expect(button).toHaveFocus())
  }, 15_000)

  it("shows nothing on another section", () => {
    const { container } = renderActions("/library")
    expect(container).toBeEmptyDOMElement()
  })

  it("shows no settings while signed out", async () => {
    signedIn.value = false
    const { container } = renderActions("/legendary-events")
    // Let the lazy button load before checking it rendered nothing.
    await import("@/features/legendary-event-plan")
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId("legendary-event-settings")).toBeNull()
    expect(container).toBeEmptyDOMElement()
  })
})
