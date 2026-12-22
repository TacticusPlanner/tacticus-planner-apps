import { fireEvent, render, screen, waitFor, within } from "@/test/render"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { save, settings } = vi.hoisted(() => ({
  save: vi.fn(),
  settings: {
    dailyEnergy: 538,
    xpBookRarity: "Epic",
    preferences: [] as string[],
    revision: 7,
  },
}))
const onOpenChange = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock("@/shared/local-data", async () => {
  const { globalValuesFixture } =
    await import("@workspace/game-catalog/testing")
  return {
    useCatalogDataset: (
      _key: string,
      select: (records: unknown[]) => unknown
    ) => ({ status: "ready", data: select([globalValuesFixture]) }),
  }
})

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.method === "GET" ? settings : save(call.body)
    ),
  }
})

import { usePlanningSettings } from "../model/use-planning-settings"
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
    onOpenChange.mockReset()
    settings.dailyEnergy = 538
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
})
