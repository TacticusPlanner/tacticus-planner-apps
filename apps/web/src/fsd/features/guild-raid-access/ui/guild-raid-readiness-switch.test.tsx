import { render, screen, waitFor } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { api } = vi.hoisted(() => ({
  api: { getSettings: vi.fn(), putSettings: vi.fn() },
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path === "/api/v1/settings")
        return call.method === "GET"
          ? api.getSettings()
          : api.putSettings(call.body)
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { GuildRaidReadinessSwitch } from "./guild-raid-readiness-switch"

const stored = {
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences: ["LegendaryEventShowPaidOptions"],
  guildRaidTokens: {
    colourBy: "Thresholds",
    fullSpendAt: null,
    warnBelow: null,
  },
  revision: 3,
}

const renderSwitch = () =>
  render(<GuildRaidReadinessSwitch />, { auth: { authenticated: true } })

describe("GuildRaidReadinessSwitch", () => {
  beforeEach(() => {
    api.getSettings.mockReset()
    api.putSettings.mockReset()
  })

  it("is on for an account that never changed it", async () => {
    api.getSettings.mockResolvedValue(stored)
    renderSwitch()

    const toggle = screen.getByTestId("guild-raid-readiness-switch")
    expect(toggle).toBeDisabled()
    await waitFor(() => expect(toggle).toBeEnabled())
    expect(toggle).toBeChecked()
  })

  it("turning it off saves the preference with the account's other settings", async () => {
    const user = userEvent.setup()
    api.getSettings.mockResolvedValue(stored)
    api.putSettings.mockImplementation((body: typeof stored) =>
      Promise.resolve({ ...body, revision: 4 })
    )
    renderSwitch()
    const toggle = screen.getByTestId("guild-raid-readiness-switch")
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)

    await waitFor(() =>
      expect(api.putSettings).toHaveBeenCalledWith({
        ...stored,
        preferences: [
          "LegendaryEventShowPaidOptions",
          "GuildRaidHideReadiness",
        ],
      })
    )
    await waitFor(() => expect(toggle).toBeEnabled())
    expect(toggle).not.toBeChecked()
  })

  it("puts the switch back and shows an error when the save fails", async () => {
    const user = userEvent.setup()
    api.getSettings.mockResolvedValue(stored)
    api.putSettings.mockRejectedValue(new ApiError(500, "down"))
    renderSwitch()
    const toggle = screen.getByTestId("guild-raid-readiness-switch")
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidReadiness.saveFailed"
    )
    expect(toggle).toBeChecked()
  })

  it("stays off-limits with a retry when the settings cannot be read", async () => {
    const user = userEvent.setup()
    api.getSettings.mockRejectedValueOnce(new ApiError(500, "down"))
    api.getSettings.mockResolvedValue({
      ...stored,
      preferences: ["GuildRaidHideReadiness"],
    })
    renderSwitch()

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("guild.raidReadiness.loadFailed")
    const toggle = screen.getByTestId("guild-raid-readiness-switch")
    expect(toggle).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "guild.retry" }))

    await waitFor(() => expect(toggle).toBeEnabled())
    expect(toggle).not.toBeChecked()
  })
})
