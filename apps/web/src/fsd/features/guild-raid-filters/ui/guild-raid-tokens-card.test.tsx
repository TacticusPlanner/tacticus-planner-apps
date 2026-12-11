import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"

const { api } = vi.hoisted(() => ({
  api: { settings: vi.fn(), save: vi.fn(), tokens: vi.fn() },
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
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
      await screen.findByRole("radio", {
        name: "guild.tokensSettings.perSeason.fromLength",
      })
    )

    expect(
      await screen.findByTestId("guild-raid-tokens-result")
    ).toHaveTextContent(
      'guild.tokensSettings.perSeason.result {"tokens":28,"days":14}'
    )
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
    await user.click(
      within(perDay).getByRole("button", {
        name: "guild.tokensSettings.increase",
      })
    )

    expect(
      await screen.findByTestId("guild-raid-tokens-result")
    ).toHaveTextContent(
      'guild.tokensSettings.perSeason.result {"tokens":42,"days":14}'
    )
    const full = within(screen.getByTestId("guild-raid-tokens-full-spend"))
    expect(full.getByTestId("number-stepper-input")).toHaveAttribute(
      "max",
      "42"
    )
    await waitFor(() =>
      expect(lastSaved()).toMatchObject({ mode: "PerDay", perDay: 3 })
    )
  })

  it("pulls the bands down when the tokens per season drop below them", async () => {
    const user = userEvent.setup()
    render(<GuildRaidTokensCard />)

    const fixed = within(await screen.findByTestId("guild-raid-tokens-fixed"))
    const input = fixed.getByTestId("number-stepper-input")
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

  it("counts 14 days of tokens when the catalog can't place the season", async () => {
    const user = userEvent.setup()
    api.tokens.mockResolvedValue(tokensRead(null))
    api.settings.mockResolvedValue(stored({ mode: "PerDay" }))
    render(<GuildRaidTokensCard />)

    expect(
      await screen.findByTestId("guild-raid-tokens-result")
    ).toHaveTextContent('{"tokens":28,"days":14}')
    await user.click(
      screen.getByRole("switch", {
        name: "guild.tokensSettings.personal.title",
      })
    )
    await waitFor(() =>
      expect(lastSaved()).toMatchObject({ allowPersonalBands: false })
    )
  })
})
