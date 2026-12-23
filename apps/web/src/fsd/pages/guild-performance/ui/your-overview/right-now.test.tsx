import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildRaidAccess } from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import {
  guildResponse,
  playerRef,
  raidSettingsResponse,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { render, screen, waitFor, within } from "@/test/render"

const api = vi.hoisted(() => ({
  guild: vi.fn(),
  settings: vi.fn(),
  readiness: vi.fn(),
  status: vi.fn(),
  refresh: vi.fn(),
  summary: vi.fn(),
  history: vi.fn(),
  tokens: vi.fn(),
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path === "/api/v1/guild") return api.guild()
      if (call.path.endsWith("/raid/settings")) return api.settings()
      if (call.path.endsWith("/readiness")) return api.readiness()
      if (call.path.endsWith("/raid-status")) return api.status()
      if (call.path.endsWith("/raid-status/refresh")) return api.refresh()
      if (call.path.endsWith("/summary")) return api.summary()
      if (call.path.endsWith("/history")) return api.history(call.params)
      if (call.path.endsWith("/tokens")) return api.tokens()
      return undefined
    }),
  }
})

import { useSeasonlessContext } from "../../model/performance-context"
import { RaidPageHarness } from "../raid-page-harness"
import { RightNow } from "./right-now"

const me = playerRef("Me", true)
const tokens = (final = false, spent: number | null = 18) => ({
  seasons: [114, 115].map((season, index) => ({
    season,
    final: index === 0 || final,
    startsAt: null,
    endsAt: null,
    tokenDays: null,
    tokensPerSeason: 28,
  })),
  players: [
    {
      player: me,
      cells: [
        { tokens: 26, bombs: 1 },
        { tokens: spent, bombs: 0 },
      ],
      averageTokens: 25.5,
      averageBombs: 1,
    },
  ],
  guild: { cells: [], averageTokens: null, averageBombs: null },
})
const history = (pis: (number | null)[]) => ({
  seasons: pis.map((_, index) => ({
    season: 116 - pis.length + index,
    final: true,
    startsAt: null,
    endsAt: null,
    matched: true,
    median: 1,
    rankedPlayers: null,
  })),
  players: [
    {
      player: me,
      cells: pis.map((pi) => ({
        pi,
        hits: pi === null ? null : 4,
        rank: null,
      })),
    },
  ],
})

function Cards() {
  const { flags, locale, view } = useSeasonlessContext()
  return <RightNow flags={flags} locale={locale} view={view} />
}
const renderCards = (access: GuildRaidAccess = "OwnAndAggregates") =>
  render(
    <RaidPageHarness access={access}>
      <Cards />
    </RaidPageHarness>
  )
const card = async (page: string) => {
  const element = await screen.findByTestId(`right-now-${page}`)
  await waitFor(() => expect(within(element).queryByRole("status")).toBeNull())
  return within(element)
}

beforeEach(() => {
  api.guild.mockReset().mockResolvedValue(guildResponse("OwnAndAggregates"))
  api.settings.mockReset().mockResolvedValue(raidSettingsResponse())
  api.refresh.mockReset().mockReturnValue(new Promise(() => {}))
  api.readiness
    .mockReset()
    .mockResolvedValue(
      readinessResponse([readinessRowOf("Me", 2, { player: me })])
    )
  api.tokens.mockReset().mockResolvedValue(tokens())
  api.history.mockReset().mockResolvedValue(history([1.06, 1.09]))
})

describe("Right now", () => {
  it("shows the worked example, each card linking to its page", async () => {
    renderCards()

    const ready = await card("readiness")
    expect(ready.getByText("2/3")).toBeInTheDocument()
    expect(ready.getByText("in 4h 12m")).toBeInTheDocument()
    expect(ready.getByText("Ready")).toBeInTheDocument()
    expect(ready.getByRole("link")).toHaveAttribute(
      "href",
      "/guild/raid/overview"
    )
    const spent = await card("tokens")
    expect(spent.getByText("18 so far of 28")).toBeInTheDocument()
    expect(spent.getByText("Last season 26 · average 25.5")).toBeInTheDocument()
    expect(spent.getByRole("link")).toHaveAttribute(
      "href",
      "/guild/raid/tokens"
    )
    const trend = await card("history")
    expect(trend.getByText("1.09")).toHaveClass("text-band-around")
    expect(trend.getByText("+0.03 since last season")).toBeInTheDocument()
    expect(trend.getByRole("link")).toHaveAttribute(
      "href",
      "/guild/raid/history"
    )
  })

  it("leaves out a card whose page is hidden, without reading it", async () => {
    api.settings.mockResolvedValue(raidSettingsResponse(["history"]))
    renderCards()
    await card("readiness")
    await waitFor(() =>
      expect(screen.queryByTestId("right-now-history")).toBeNull()
    )
    expect(screen.getByTestId("right-now-tokens")).toBeInTheDocument()
  })

  it("keeps the caller's own card when every page is hidden, linking nowhere", async () => {
    api.settings.mockResolvedValue(
      raidSettingsResponse(["overview", "history", "tokens"])
    )
    renderCards()
    await screen.findByTestId("your-guild-now")
    const ready = await card("readiness")
    expect(ready.getByText("2/3")).toBeInTheDocument()
    expect(ready.queryByRole("link")).toBeNull()
    expect(screen.queryByTestId("right-now-tokens")).toBeNull()
    expect(screen.queryByTestId("right-now-history")).toBeNull()
  })

  it("shows the guild's totals to a role that doesn't see the Overview", async () => {
    api.settings.mockResolvedValue(raidSettingsResponse(["overview"]))
    renderCards()
    const guild = within(await screen.findByTestId("your-guild-now"))
    expect(await guild.findByText("41–43 / 72")).toBeInTheDocument()
    expect(guild.getByText("Wasting regeneration")).toBeInTheDocument()
    expect(guild.getByTestId("readiness-as-of")).toBeInTheDocument()
    expect(guild.getByTestId("readiness-hide")).toHaveAttribute(
      "href",
      "/guild/settings/personal"
    )
    // One read, and one refresh of old hits, for both sections.
    expect(api.readiness).toHaveBeenCalledTimes(1)
  })

  it("leaves the totals to the Overview for a role that sees it, and out at Own hits only", async () => {
    const seen = renderCards()
    await card("readiness")
    expect(screen.queryByTestId("your-guild-now")).toBeNull()
    seen.unmount()

    api.settings.mockResolvedValue(raidSettingsResponse(["overview"]))
    renderCards("Own")
    const ready = await card("readiness")
    await waitFor(() => expect(ready.queryByRole("link")).toBeNull())
    expect(screen.queryByTestId("your-guild-now")).toBeNull()
  })

  it("shows an unconfirmed member the totals alone", async () => {
    api.settings.mockResolvedValue(raidSettingsResponse(["overview"]))
    api.readiness.mockResolvedValue(readinessResponse([]))
    renderCards("GuildAggregates")
    const guild = within(await screen.findByTestId("your-guild-now"))
    expect(await guild.findByText("41–43 / 72")).toBeInTheDocument()
    expect(guild.queryByTestId("readiness-hide")).toBeNull()
    expect(screen.queryByTestId("your-right-now")).toBeNull()
    expect(api.history).not.toHaveBeenCalled()
  })

  it("asks a player who never synced to sync", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Me", null, { player: me, state: "NoData" }),
      ])
    )
    renderCards()
    expect(
      (await card("readiness")).getByText(
        "Sync your player data to see your tokens"
      )
    ).toBeInTheDocument()
  })

  it("shows an opted-out caller their own figures", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Me", 2, { player: me, state: "NotShared" }),
      ])
    )
    renderCards()
    expect((await card("readiness")).getByText("2/3")).toBeInTheDocument()
  })

  it("shows the last final season when none is live", async () => {
    api.tokens.mockResolvedValue(tokens(true, 24))
    renderCards()
    const spent = await card("tokens")
    expect(spent.getByText("Tokens in season 115")).toBeInTheDocument()
    expect(spent.getByText("24 of 28")).toBeInTheDocument()
  })

  it("names an earlier season, shows one PI without a change, and no PI not at all", async () => {
    api.history.mockResolvedValue(history([1.0, null, 1.1]))
    const first = renderCards()
    expect(
      (await card("history")).getByText("+0.10 since season 113")
    ).toBeInTheDocument()
    first.unmount()

    api.history.mockResolvedValue(history([1.05]))
    const second = renderCards()
    expect((await card("history")).getByText("1.05")).toBeInTheDocument()
    expect(screen.queryByText(/since/)).toBeNull()
    second.unmount()

    api.history.mockResolvedValue(history([null]))
    renderCards()
    await card("readiness")
    await waitFor(() =>
      expect(screen.queryByTestId("right-now-history")).toBeNull()
    )
  })

  it("keeps a failure in its own card, with Retry", async () => {
    const user = userEvent.setup()
    api.tokens.mockRejectedValueOnce(new ApiError(500, "down"))
    renderCards()

    const failed = await card("tokens")
    expect(await failed.findByRole("alert")).toBeInTheDocument()
    expect((await card("readiness")).getByText("2/3")).toBeInTheDocument()
    await user.click(failed.getByRole("button"))
    expect(await failed.findByText("18 so far of 28")).toBeInTheDocument()
  })
})
