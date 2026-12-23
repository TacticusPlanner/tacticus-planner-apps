import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  guildResponse,
  playerRef,
  raidSettingsResponse,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { render, screen, waitFor } from "@/test/render"

vi.mock("@/shared/tour", () => ({ useTourPageSteps: vi.fn() }))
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

import { GuildPerformanceLayout } from "./guild-performance-layout"
import { HistoryTab } from "./history/history-tab"
import { OverviewTab } from "./overview/overview-tab"
import { PerformanceTab } from "./performance/performance-tab"

function Location() {
  const { pathname, search } = useLocation()
  return <span data-testid="location">{`${pathname}${search}`}</span>
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<GuildPerformanceLayout />} path="/guild/raid">
          <Route element={<OverviewTab />} path="overview" />
          <Route element={<HistoryTab />} path="history" />
          <Route element={<PerformanceTab />} path="performance" />
          <Route element={null} path="*" />
        </Route>
      </Routes>
      <Location />
      <Link to="/guild/raid/history">nav history</Link>
      <Link to="/guild/raid/performance">nav performance</Link>
      <Link to="/guild/raid/damage">nav damage</Link>
    </MemoryRouter>
  )

const refs = [
  { season: 115, final: false, startsAt: null, endsAt: null },
  { season: 113, final: true, startsAt: null, endsAt: null },
]
const magnus = { bossId: "guildBossAvatarMagnus", difficulty: "Legendary" }

beforeEach(() => {
  api.guild.mockReset().mockResolvedValue(guildResponse("WholeGuild"))
  api.settings.mockReset().mockResolvedValue(raidSettingsResponse())
  api.status.mockReset().mockReturnValue(new Promise(() => {}))
  api.refresh.mockReset().mockReturnValue(new Promise(() => {}))
  api.readiness
    .mockReset()
    .mockResolvedValue(readinessResponse([readinessRowOf("Abe", 2)]))
  api.summary.mockReset().mockResolvedValue({
    season: 113,
    seasons: refs,
    filter: {
      bosses: [magnus],
      automatic: true,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
      excludedPlayers: [],
    },
    availableBosses: [{ ...magnus, set: 2 }],
    totals: {
      battleDamage: 1,
      battleHits: 1,
      bombs: 0,
      mainBossKills: 0,
    },
    overall: null,
    enemies: [],
    loops: [],
    comps: [],
    players: ["Abe", "Bo"].map((label) => ({
      player: playerRef(label),
      hits: 1,
      damage: 1,
      averageDamage: 1,
      maxDamage: 1,
      pi: 1,
      enemies: [],
    })),
  })
  api.history.mockReset().mockResolvedValue({
    seasons: refs.toReversed().map((ref) => ({
      ...ref,
      matched: true,
      median: 1,
      rankedPlayers: 2,
    })),
    players: ["Abe", "Bo"].map((label) => ({
      player: playerRef(label),
      cells: refs.map(() => ({ pi: 1, hits: 1, rank: 1 })),
    })),
  })
})

const season = async () =>
  (await screen.findByTestId("gp-season")).querySelector("button")

describe("Pages that ignore the season", () => {
  it("greys out the season and the filters on the Overview", async () => {
    const reason = "Overview shows the raid as it is now and ignores filters"
    renderAt("/guild/raid/overview?season=113&enc=all")

    expect(await screen.findByTestId("readiness-tiles")).toBeInTheDocument()
    const control = await season()
    expect(control).toHaveTextContent("Live now")
    expect(control).toHaveAccessibleDescription(reason)
    const filters = screen.getByTestId("gp-filters")
    expect(filters).toHaveAttribute("aria-disabled", "true")
    expect(filters).toHaveAccessibleDescription(reason)
  })

  it("keeps the filters on History, applies them, and leaves the view in the URL", async () => {
    const user = userEvent.setup()
    renderAt("/guild/raid/damage?season=113&enc=all")
    await screen.findByTestId("gp-toolbar")
    await user.click(screen.getByRole("link", { name: "nav history" }))

    expect(await screen.findByTestId("history-chart")).toBeInTheDocument()
    const control = await season()
    expect(control).toHaveTextContent("Last 12 seasons")
    expect(control).toHaveAccessibleDescription(
      "History covers the last 12 seasons"
    )
    expect(screen.getByTestId("gp-filters")).not.toHaveAttribute(
      "aria-disabled",
      "true"
    )
    expect(api.history).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.objectContaining({ encounters: "All" }) as unknown,
      })
    )
    await user.click(screen.getByRole("link", { name: "nav damage" }))
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/guild/raid/damage?season=113&enc=all"
      )
    )
  })

  it("keeps the player picked on History when Performance opens", async () => {
    const user = userEvent.setup()
    renderAt("/guild/raid/history")
    const select = await screen.findByTestId("history-player")
    await user.click(select.querySelector("[role=combobox]")!)
    await user.click(await screen.findByRole("option", { name: "Bo" }))
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("pp=id-Bo")
    )

    await user.click(screen.getByRole("link", { name: "nav performance" }))
    const performance = await screen.findByTestId("performance-player-select")
    expect(performance).toHaveTextContent("Bo")
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/guild/raid/performance?pp=id-Bo"
    )
  })
})
