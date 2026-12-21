import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"

const { api } = vi.hoisted(() => ({
  api: { settings: vi.fn(), save: vi.fn(), tokens: vi.fn() },
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path === "/api/v1/guild/raid/settings") {
        return call.method === "PUT" ? api.save(call.body) : api.settings()
      }
      if (call.path === "/api/v1/guild/raid/tokens") return api.tokens()
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { GuildRaidDefaultsCard } from "./guild-raid-defaults-card"
import { GuildRaidTokensCard } from "./guild-raid-tokens-card"

const defaults = {
  mode: "Fixed",
  perSeason: 28,
  perDay: 2,
  fullSpendAt: 26,
  warnBelow: 23,
  allowPersonalBands: true,
}

const stored = (tokens: Record<string, unknown> = {}) => ({
  firstPage: { leaders: "overview", members: "yourOverview" },
  hiddenPages: { officers: [], members: ["overview"] },
  privacy: { teamMinimumPlayers: 3, showNames: false },
  defaultFilter: {
    bosses: null,
    encounters: "Boss",
    damage: "Battle",
    kills: "Exclude",
  },
  tokens: { ...defaults, ...tokens },
  revision: 3,
  updatedAt: null,
  updatedBy: null,
})

/** The PUT body back as the stored settings, one revision on. */
const echo = (body: { revision: number }) => ({
  ...body,
  revision: body.revision + 1,
  updatedAt: "2026-12-10T14:05:00Z",
  updatedBy: { playerId: "p-1", label: "Kaela" },
})

const tokensRead = (tokenDays: number | null) => ({
  seasons: [
    {
      season: 115,
      final: false,
      startsAt: null,
      endsAt: null,
      tokenDays,
      tokensPerSeason: 28,
    },
  ],
  players: [],
  guild: { cells: [], averageTokens: null, averageBombs: null },
})

beforeEach(() => {
  api.settings.mockReset().mockResolvedValue(stored())
  api.save.mockReset().mockImplementation(async (body) => echo(body))
  api.tokens.mockReset().mockResolvedValue(tokensRead(14))
})

const lastSaved = () =>
  (api.save.mock.lastCall?.[0] as { tokens: unknown } | undefined)?.tokens

describe("GuildRaidTokensCard", () => {
  it("switches to per-day tokens and saves them with the other settings", async () => {
    const user = userEvent.setup()
    render(<GuildRaidTokensCard />)

    await user.click(
      await screen.findByRole("radio", { name: "From season length" })
    )

    expect(
      await screen.findByText("= 28 per season (14 days of tokens)")
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(lastSaved()).toEqual({ ...defaults, mode: "PerDay" })
    )
    expect(api.save.mock.lastCall?.[0]).toMatchObject({
      revision: 3,
      firstPage: { leaders: "overview", members: "yourOverview" },
    })
  })

  it("works out three tokens a day over the season's days of tokens", async () => {
    const user = userEvent.setup()
    api.settings.mockResolvedValue(stored({ mode: "PerDay" }))
    render(<GuildRaidTokensCard />)

    const perDay = await screen.findByTestId("guild-raid-tokens-per-day")
    await user.click(within(perDay).getByRole("button", { name: "Raise" }))

    expect(
      await screen.findByText("= 42 per season (14 days of tokens)")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("spinbutton", { name: "Full spend at" })
    ).toHaveAttribute("max", "42")
    await waitFor(() =>
      expect(lastSaved()).toMatchObject({ mode: "PerDay", perDay: 3 })
    )
  })

  it("pulls the bands down when the tokens per season drop below them", async () => {
    const user = userEvent.setup()
    render(<GuildRaidTokensCard />)

    const input = await screen.findByRole("spinbutton", {
      name: "Tokens per season",
    })
    await user.clear(input)
    await user.type(input, "20{Enter}")

    await waitFor(() =>
      expect(lastSaved()).toEqual({
        ...defaults,
        perSeason: 20,
        fullSpendAt: 20,
        warnBelow: 20,
      })
    )
  })

  it("reads Tokens again once a new count is stored, and not for a band", async () => {
    const user = userEvent.setup()
    render(<GuildRaidTokensCard />)
    const input = await screen.findByRole("spinbutton", {
      name: "Tokens per season",
    })
    await waitFor(() => expect(api.tokens).toHaveBeenCalledTimes(1))

    const warn = within(screen.getByTestId("guild-raid-tokens-warn-below"))
    await user.click(warn.getByRole("button", { name: "Lower" }))
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1))
    expect(api.tokens).toHaveBeenCalledTimes(1)

    await user.clear(input)
    await user.type(input, "30{Enter}")
    await waitFor(() => expect(api.tokens).toHaveBeenCalledTimes(2))
  })

  it("counts the fixed tokens when the catalog can't place the season, as the API does", async () => {
    const user = userEvent.setup()
    api.tokens.mockResolvedValue(tokensRead(null))
    api.settings.mockResolvedValue(stored({ mode: "PerDay", perDay: 3 }))
    render(<GuildRaidTokensCard />)

    expect(
      await screen.findByText("= 28 per season (season length unknown)")
    ).toBeInTheDocument()
    // Not 3 x 14 = 42, which the API would refuse.
    expect(
      screen.getByRole("spinbutton", { name: "Full spend at" })
    ).toHaveAttribute("max", "28")
    await user.click(
      screen.getByRole("switch", {
        name: "Let members set their own bands",
      })
    )
    await waitFor(() =>
      expect(lastSaved()).toMatchObject({ allowPersonalBands: false })
    )
  })

  it("shows the defaults from an API that predates the tokens settings", async () => {
    const user = userEvent.setup()
    api.settings.mockResolvedValue({ ...stored(), tokens: undefined })
    api.save.mockImplementation(async (body) => ({
      ...echo(body),
      tokens: undefined,
    }))
    render(<GuildRaidTokensCard />)

    const toggle = await screen.findByRole("switch", {
      name: "Let members set their own bands",
    })
    await user.click(toggle)

    await waitFor(() => expect(api.save).toHaveBeenCalled())
    await waitFor(() => expect(toggle).toBeChecked())
  })

  it("saves on the revision another card's save, still on its way, returns", async () => {
    const user = userEvent.setup()
    let finishFirst: () => void = () => {}
    api.save.mockImplementationOnce(
      (body) =>
        new Promise((resolve) => {
          finishFirst = () => resolve(echo(body))
        })
    )
    const { rerender } = render(<GuildRaidDefaultsCard />)
    await user.click((await screen.findAllByRole("switch"))[0]!)
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1))

    // The leader moves to the Tokens category before the first save returns.
    rerender(<GuildRaidTokensCard />)
    await user.click(
      await screen.findByRole("switch", {
        name: "Let members set their own bands",
      })
    )
    finishFirst()

    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(2))
    const [first, second] = api.save.mock.calls.map((call) => call[0])
    expect([first.revision, second.revision]).toEqual([3, 4])
    // The first card's change is still in the second save.
    expect({ ...second, tokens: null, revision: 0 }).toEqual({
      ...first,
      tokens: null,
      revision: 0,
    })
    expect(second.tokens.allowPersonalBands).toBe(false)
  })

  it("offers a retry when the settings don't load", async () => {
    const user = userEvent.setup()
    api.settings.mockRejectedValue(new ApiError(500, "down"))
    render(<GuildRaidTokensCard />)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load the tokens settings"
    )
    api.settings.mockResolvedValue(stored())
    await user.click(screen.getByRole("button", { name: "Retry" }))

    expect(
      await screen.findByRole("spinbutton", { name: "Tokens per season" })
    ).toHaveValue(28)
  })

  it("puts the stored value back when a save fails", async () => {
    const user = userEvent.setup()
    api.save.mockRejectedValue(new ApiError(500, "down"))
    render(<GuildRaidTokensCard />)

    await user.click(
      await screen.findByRole("switch", {
        name: "Let members set their own bands",
      })
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save the change"
    )
    await waitFor(() =>
      expect(
        screen.getByRole("switch", {
          name: "Let members set their own bands",
        })
      ).toBeChecked()
    )
  })

  it("shows another leader's values after a conflict", async () => {
    const user = userEvent.setup()
    api.save.mockRejectedValue(
      new ApiError(409, "conflict", { issueCode: "concurrency" })
    )
    render(<GuildRaidTokensCard />)
    const input = await screen.findByRole("spinbutton", {
      name: "Tokens per season",
    })
    api.settings.mockResolvedValue(stored({ perSeason: 40 }))

    await user.clear(input)
    await user.type(input, "30{Enter}")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Another leader changed these settings. Their values are shown now."
    )
    await waitFor(() =>
      expect(
        screen.getByRole("spinbutton", { name: "Tokens per season" })
      ).toHaveValue(40)
    )
  })
})
