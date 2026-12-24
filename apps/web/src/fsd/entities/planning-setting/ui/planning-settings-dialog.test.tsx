import { fireEvent, render, screen, waitFor, within } from "@/test/render"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { save, readSettings, settings, roster } = vi.hoisted(() => ({
  /** The roster chunk's read. */
  roster: {
    status: "ready",
    data: [] as unknown[] | null,
    retry: vi.fn(),
  },
  save: vi.fn(),
  readSettings: vi.fn(),
  settings: {
    dailyEnergy: 538,
    xpBookRarity: "Epic",
    preferences: [] as string[],
    excludedRaidLocations: [] as unknown[],
    xpIncome: { xpPerDay: null, calculator: null } as Record<string, unknown>,
    revision: 7,
  },
}))
const onOpenChange = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { xp?: string; field?: string }) =>
      values?.xp
        ? `${key} ${values.xp} XP`
        : values?.field
          ? `${key}: ${values.field}`
          : key,
    i18n: { resolvedLanguage: "en" },
  }),
}))

vi.mock("@/shared/local-data", async () => {
  const { globalValuesFixture, progressionRulesFixture } =
    await import("@workspace/game-catalog/testing")
  const records: Record<string, unknown[]> = {
    "global-values": [globalValuesFixture],
    "progression-rules": [progressionRulesFixture],
  }
  const ready = <T, R>(value: T, select?: (value: T) => R) => ({
    status: "ready",
    data: select ? select(value) : value,
  })
  return {
    toById: () => new Map(),
    useCatalogDataset: (key: string, select?: (value: unknown[]) => unknown) =>
      ready(records[key] ?? [], select),
    usePlayerChunk: (_key: string, select?: (value: unknown) => unknown) =>
      roster.status === "ready" ? ready(roster.data, select) : { ...roster },
  }
})

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.method === "GET" ? readSettings() : save(call.body)
    ),
  }
})

import { usePlanningSettings } from "../model/use-planning-settings"
import { DEFAULT_XP_ANSWERS } from "../model/xp-income"
import { PlanningSettingsDialog } from "./planning-settings-dialog"

async function pickRarity(rarity: string) {
  fireEvent.click(screen.getByTestId("planning-settings-xp-book-rarity"))
  fireEvent.click(
    within(await screen.findByRole("listbox")).getByText(
      `progression:rarities.${rarity}`
    )
  )
}

/** The dialog opened once the account's settings are in, as pages open it. */
async function openDialog() {
  function Page() {
    const { loading } = usePlanningSettings()
    return loading ? null : (
      <PlanningSettingsDialog open onOpenChange={onOpenChange} />
    )
  }
  render(<Page />, { auth: { authenticated: true } })
  await screen.findByTestId("planning-settings-energy-value")
}

describe("PlanningSettingsDialog", () => {
  beforeEach(() => {
    save
      .mockReset()
      .mockImplementation((next: typeof settings) =>
        Promise.resolve({ ...next, revision: next.revision + 1 })
      )
    readSettings.mockReset().mockImplementation(() => settings)
    onOpenChange.mockReset()
    settings.dailyEnergy = 538
    settings.excludedRaidLocations = []
    settings.xpIncome = { xpPerDay: null, calculator: null }
    roster.status = "ready"
    roster.data = []
  })

  it("shows the synchronized energy and rarity and saves nothing on open", async () => {
    await openDialog()

    expect(
      screen.getByTestId("planning-settings-energy-value")
    ).toHaveTextContent("538 · 50 BS")
    expect(
      screen.getByTestId("planning-settings-xp-book-rarity")
    ).toHaveTextContent("progression:rarities.Epic")
    expect(save).not.toHaveBeenCalled()
  })

  it("saves a new XP-book rarity as soon as it is picked", async () => {
    await openDialog()

    await pickRarity("Legendary")

    await waitFor(() => {
      expect(save).toHaveBeenCalledWith({
        dailyEnergy: 538,
        xpBookRarity: "Legendary",
        preferences: [],
        excludedRaidLocations: [],
        xpIncome: { xpPerDay: null, calculator: null },
        revision: 7,
      })
    })
  })

  it("saves a released energy step with the rarity picked before it", async () => {
    await openDialog()

    await pickRarity("Legendary")
    const thumb = screen.getByRole("slider")
    fireEvent.keyDown(thumb, { key: "ArrowRight" })

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    // The second write sends the revision the first one returned.
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ xpBookRarity: "Legendary", revision: 8 })
    )
    expect(save.mock.lastCall?.[0].dailyEnergy).not.toBe(538)
  })

  it("has one Done button that closes without saving", async () => {
    await openDialog()

    expect(
      screen.queryByText("goals.planningSettings.cancel")
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId("planning-settings-done"))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(save).not.toHaveBeenCalled()
  })

  it("displays a failed save and clears it on the next change", async () => {
    save.mockRejectedValueOnce(new Error("network"))
    await openDialog()

    await pickRarity("Legendary")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "goals.planningSettings.error"
    )

    await pickRarity("Mythic")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await waitFor(() => {
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ xpBookRarity: "Mythic", revision: 7 })
      )
    })
  })

  it("saves Raidable only at once, after an energy edit still being saved", async () => {
    await openDialog()
    const toggle = screen.getByRole("switch", {
      name: "goals.planningSettings.raidableOnly",
    })
    expect(toggle).not.toBeChecked()

    fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" })
    fireEvent.click(toggle)
    expect(toggle).toBeChecked()

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    const [energyWrite, switchWrite] = save.mock.calls.map(([body]) => body)
    expect(energyWrite).toMatchObject({ preferences: [], revision: 7 })
    expect(switchWrite).toEqual({
      ...energyWrite,
      preferences: ["PlanRaidableOnly"],
      revision: 8,
    })
  })

  it("turns Raidable only back and shows the error when it can't be saved", async () => {
    save.mockRejectedValueOnce(new Error("network"))
    await openDialog()
    const toggle = screen.getByTestId("planning-settings-raidable-only")

    fireEvent.click(toggle)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "goals.planningSettings.error"
    )
    await waitFor(() => expect(toggle).not.toBeChecked())
  })

  it("saves the raid order and Fewer raids for every plan", async () => {
    await openDialog()
    const combined = screen.getByRole("radio", {
      name: "goals.planningSettings.raidOrderCombined",
    })
    expect(combined).not.toBeChecked()

    fireEvent.click(combined)
    fireEvent.click(
      screen.getByRole("switch", { name: "goals.planningSettings.fewerRaids" })
    )

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        preferences: ["PlanCombineGoals", "PlanFewerRaids"],
      })
    )
  })

  it("leaves a campaign type out for one rarity, and allows everything again", async () => {
    await openDialog()
    expect(
      screen.getByTestId("planning-settings-locations-summary")
    ).toHaveTextContent("goals.planningSettings.locationsAll")
    fireEvent.click(screen.getByTestId("planning-settings-locations-toggle"))
    const cell = screen.getByTestId("planning-settings-location-Common-Elite")
    expect(cell).toBeChecked()

    fireEvent.click(cell)

    expect(cell).not.toBeChecked()
    await waitFor(() =>
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({
          excludedRaidLocations: [
            { material: "Common", campaignType: "Elite" },
          ],
        })
      )
    )

    fireEvent.click(screen.getByTestId("planning-settings-locations-reset"))
    expect(cell).toBeChecked()
    // The button is gone, so focus moves to the first box.
    expect(document.activeElement).toBe(cell)
    await waitFor(() =>
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ excludedRaidLocations: [] })
      )
    )
  })

  const pickIncome = (mode: string) =>
    fireEvent.click(
      screen.getByRole("radio", {
        name: `goals.planningSettings.xpIncome.modes.${mode}`,
      })
    )
  const lastIncome = () => save.mock.lastCall?.[0].xpIncome

  it("saves books a day as XP, and counts none again", async () => {
    await openDialog()
    pickIncome("typed")

    // Epic books, the chosen rarity: 2,500 XP each.
    const books = screen.getByTestId("planning-settings-xp-books")
    fireEvent.change(books, { target: { value: "1,5" } })
    fireEvent.blur(books)

    await waitFor(() => expect(lastIncome()?.xpPerDay).toBe(3750))
    expect(screen.getByTestId("planning-settings-xp-typed")).toHaveTextContent(
      "3,750 XP"
    )

    pickIncome("off")
    await waitFor(() => expect(lastIncome()?.xpPerDay).toBe(0))
    expect(
      screen.queryByTestId("planning-settings-xp-books")
    ).not.toBeInTheDocument()
  })

  it("works the income out from the answers, and starts a typed amount from it", async () => {
    await openDialog()
    pickIncome("calculator")
    await waitFor(() =>
      expect(lastIncome()).toMatchObject({
        xpPerDay: null,
        calculator: { arenaLeague: "HonorGuard", crusadeBooksPerWeek: 0 },
      })
    )
    const total = () =>
      Number(
        screen
          .getByTestId("planning-settings-xp-total")
          .textContent.replaceAll(/\D/g, "")
      )
    const before = total()

    fireEvent.click(
      screen.getByRole("button", {
        name: "goals.planningSettings.xpIncome.increase: goals.planningSettings.xpIncome.crusadeBooksPerWeek",
      })
    )
    await waitFor(() =>
      expect(lastIncome()?.calculator.crusadeBooksPerWeek).toBe(1)
    )
    // One Mythic book a week: 62,500 XP over seven days.
    expect(Math.abs(total() - before - 62_500 / 7)).toBeLessThan(1.5)

    const calculated = total()
    pickIncome("typed")
    await waitFor(() => expect(lastIncome()?.xpPerDay).toBe(calculated))
    // The answers stay for the next time.
    expect(lastIncome()?.calculator.crusadeBooksPerWeek).toBe(1)
  })

  it("keeps the books input when a saved amount is cleared", async () => {
    settings.xpIncome = { xpPerDay: 5000, calculator: null }
    await openDialog()

    const books = screen.getByTestId("planning-settings-xp-books")
    fireEvent.change(books, { target: { value: "" } })
    fireEvent.blur(books)

    await waitFor(() => expect(lastIncome()?.xpPerDay).toBe(0))
    expect(screen.getByTestId("planning-settings-xp-books")).toHaveValue("")
  })

  it("offers no income to edit until the calculator's data is read, and retries a failed read", async () => {
    const calculator = { ...DEFAULT_XP_ANSWERS, crusadeBooksPerWeek: 2 }
    settings.xpIncome = { xpPerDay: null, calculator }
    roster.status = "error"
    await openDialog()

    const field = within(screen.getByTestId("planning-settings-xp-income"))
    expect(field.queryByRole("radio")).not.toBeInTheDocument()
    fireEvent.click(field.getByTestId("local-read-retry"))
    expect(roster.retry).toHaveBeenCalled()
  })

  it("offers no income to edit before the account's settings arrive", async () => {
    let answer = () => {}
    readSettings.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve(settings)
        })
    )
    settings.xpIncome = { xpPerDay: 5000, calculator: null }
    render(<PlanningSettingsDialog open onOpenChange={onOpenChange} />, {
      auth: { authenticated: true },
    })
    expect(
      screen.getByTestId("planning-settings-xp-income-loading")
    ).toBeInTheDocument()

    answer()
    expect(await screen.findByTestId("planning-settings-xp-books")).toHaveValue(
      "2"
    )
  })

  it("asks for a sync when no roster has been read, and for no next tier at the last one", async () => {
    roster.data = null
    settings.xpIncome = {
      xpPerDay: null,
      calculator: {
        ...DEFAULT_XP_ANSWERS,
        buysBooksFromRogueTrader: true,
        raidClearRarity: "Mythic",
      },
    }
    await openDialog()

    expect(
      screen.getByText("goals.planningSettings.xpIncome.rosterNotSynced")
    ).toBeInTheDocument()
    expect(screen.queryByTestId("xp-income-extraRaidBosses")).toBeNull()
  })

  it("opens on settings cached before XP income was served", async () => {
    settings.xpIncome = undefined as never
    await openDialog()

    expect(
      screen.getByRole("radio", {
        name: "goals.planningSettings.xpIncome.modes.off",
      })
    ).toBeChecked()
  })

  it("keeps the stored locations when a box is cleared before the settings arrive", async () => {
    const mirror = { material: "Epic", campaignType: "Mirror" }
    settings.excludedRaidLocations = [mirror]
    let answer = () => {}
    readSettings.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve(settings)
        })
    )
    render(<PlanningSettingsDialog open onOpenChange={onOpenChange} />, {
      auth: { authenticated: true },
    })
    fireEvent.click(screen.getByTestId("planning-settings-locations-toggle"))

    fireEvent.click(
      screen.getByTestId("planning-settings-location-Common-Elite")
    )
    answer()

    const elite = { material: "Common", campaignType: "Elite" }
    await waitFor(() =>
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ excludedRaidLocations: [mirror, elite] })
      )
    )
    expect(
      screen.getByTestId("planning-settings-location-Epic-Mirror")
    ).not.toBeChecked()
  })
})
