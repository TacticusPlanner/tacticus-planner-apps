import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidAccess,
  GuildRaidTokens,
} from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import { setTestAuth } from "@/test/auth"
import { render, screen, waitFor, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

const api = vi.hoisted(() => ({
  guild: vi.fn(),
  summary: vi.fn(),
  settings: vi.fn(),
  tokens: vi.fn(),
  userSettings: vi.fn(),
  saveUserSettings: vi.fn(),
  calls: [] as string[],
  observedAt: "",
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock("@workspace/ui/lib/toast", () => ({ toast: toasts }))
vi.mock("@/shared/tour", () => ({ useTourPageSteps: vi.fn() }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    // The key, then each option's value: "tokens.season|113".
    t: (key: string, options?: Record<string, unknown>) =>
      [key, ...Object.values(options ?? {}).map(String)].join("|"),
    i18n: { language: "en" },
  }),
}))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      api.calls.push(`${call.method} ${call.path}`)
      if (call.path === "/api/v1/guild") return api.guild()
      if (call.path.endsWith("/summary")) return api.summary()
      if (call.path === "/api/v1/guild/raid/settings") return api.settings()
      if (call.path === "/api/v1/guild/raid/tokens") return api.tokens()
      if (call.path === "/api/v1/settings") {
        return call.method === "PUT"
          ? api.saveUserSettings(call.body)
          : api.userSettings()
      }
      if (call.path.startsWith("/api/v1/guild/raid-status")) {
        // Each refresh observes the raid again, a minute later.
        if (call.method === "POST") {
          api.observedAt = new Date(
            Date.parse(api.observedAt) + 60_000
          ).toISOString()
        }
        return {
          state: "noActiveSeason",
          observedAt: api.observedAt,
          freshness: "fresh",
          lastGuildSyncSucceededAt: null,
          season: null,
        }
      }
      return undefined
    }),
  }
})

import { GuildPerformanceLayout } from "../guild-performance-layout"
import { DamageTab } from "../damage/damage-tab"
import { YourOverviewTab } from "../your-overview/your-overview-tab"
import { TokensTab } from "./tokens-tab"

function guild(access: GuildRaidAccess, role = "Member") {
  const leader = role === "Leader"
  return {
    state: "registered",
    guild: {
      guildId: "g-1",
      tacticusGuildId: "t-1",
      tag: "GRIM",
      name: "Iron Wake",
      level: 40,
      lastSyncSucceededAt: null,
      callerRole: role,
      canSynchronize: leader,
      callerClaimState: "verified",
      canManageMembers: leader,
      pendingClaimCount: 0,
      confirmedLeaderMemberIds: [],
      members: [],
      raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },
      callerRaidAccess: access,
    },
  }
}

const tokenSettings = {
  mode: "Fixed",
  perSeason: 28,
  perDay: 2,
  fullSpendAt: 26,
  warnBelow: 23,
  allowPersonalBands: true,
}

function settings(overrides: Record<string, unknown> = {}) {
  return {
    firstPage: { leaders: "overview", members: "yourOverview" },
    hiddenPages: { officers: [], members: ["overview"] },
    privacy: { teamMinimumPlayers: 3, showNames: false },
    defaultFilter: {
      bosses: null,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
    },
    tokens: tokenSettings,
    revision: 0,
    updatedAt: null,
    updatedBy: null,
    ...overrides,
  }
}

function summary() {
  return {
    season: 115,
    seasons: [
      {
        season: 115,
        final: false,
        startsAt: "2026-12-02T10:00:00Z",
        endsAt: "2026-12-15T10:00:00Z",
      },
      { season: 114, final: true, startsAt: null, endsAt: null },
    ],
    filter: {
      bosses: [],
      automatic: true,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
    },
    // No hits in the season: Tokens shows anyway.
    availableBosses: [],
    totals: null,
    overall: null,
    enemies: [],
    loops: [],
    comps: [],
    players: [],
  }
}

const player = (label: string, isCaller = false, isFormer = false) => ({
  playerId: `id-${label}`,
  label,
  isCaller,
  isFormer,
})
const empty = { tokens: null, bombs: null }
const season = (number: number, final: boolean, dated = false) => ({
  season: number,
  final,
  startsAt: dated ? "2026-12-02T10:00:00Z" : null,
  endsAt: dated ? "2026-12-15T10:00:00Z" : null,
  tokenDays: dated ? 14 : null,
  tokensPerSeason: 28,
})

const rowA = {
  player: player("A", true),
  cells: [
    { tokens: 28, bombs: 3 },
    { tokens: 24, bombs: 2 },
    { tokens: 12, bombs: 1 },
  ],
  averageTokens: 26,
  averageBombs: 2.5,
}
const guildRow = {
  cells: [
    { tokens: 25, bombs: 1.5 },
    { tokens: 22, bombs: 1.5 },
    { tokens: 6, bombs: 0.5 },
  ],
  averageTokens: 23.5,
  averageBombs: 1.5,
}

/** The spec's worked example at Whole guild. */
function worked(): GuildRaidTokens {
  return {
    seasons: [season(113, true), season(114, true), season(115, false, true)],
    players: [
      {
        player: player("C", false, true),
        cells: [{ tokens: 22, bombs: 0 }, empty, empty],
        averageTokens: 22,
        averageBombs: 0,
      },
      rowA,
      {
        player: player("B"),
        cells: [empty, { tokens: 20, bombs: 1 }, { tokens: 0, bombs: 0 }],
        averageTokens: 20,
        averageBombs: 1,
      },
    ],
    guild: guildRow,
  }
}

const userSettings = (guildRaidTokens?: Record<string, unknown>) => ({
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences: [],
  revision: 3,
  legendaryEventTileHidden: [],
  ...(guildRaidTokens ? { guildRaidTokens } : {}),
})

function Location() {
  const location = useLocation()
  return (
    <span data-testid="location">{`${location.pathname}${location.search}`}</span>
  )
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<GuildPerformanceLayout />} path="/guild/raid">
          <Route element={<DamageTab />} path="damage" />
          <Route element={<YourOverviewTab />} path="your-overview" />
          <Route element={<TokensTab />} path="tokens" />
        </Route>
      </Routes>
      <Location />
      <Link to="/guild/raid/tokens">nav tokens</Link>
      <Link to="/guild/raid/damage">nav damage</Link>
    </MemoryRouter>
  )
}

const rowLabels = (table: HTMLElement) =>
  within(table)
    .getAllByTestId("tokens-row")
    .map((row) => within(row).getAllByRole("rowheader")[0]?.textContent)

const cellTexts = (row: HTMLElement) =>
  within(row)
    .getAllByTestId("tokens-cell")
    .map((cell) => cell.textContent)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-10T18:00:00Z"))
  setTestAuth({ authenticated: true })
  api.calls.length = 0
  // Observed a minute ago, so a leader's page doesn't refresh the raid by itself.
  api.observedAt = "2026-12-10T17:59:00Z"
  toasts.error.mockReset()
  api.guild.mockReset().mockResolvedValue(guild("WholeGuild", "Leader"))
  api.summary.mockReset().mockResolvedValue(summary())
  api.settings.mockReset().mockResolvedValue(settings())
  api.tokens.mockReset().mockResolvedValue(worked())
  api.userSettings.mockReset().mockResolvedValue(userSettings())
  api.saveUserSettings
    .mockReset()
    .mockImplementation((body: { revision: number }) =>
      Promise.resolve({ ...body, revision: body.revision + 1 })
    )
})

afterEach(() => {
  vi.useRealTimers()
  setTestAuth({ authenticated: false })
})

describe("Tokens table", () => {
  it("shows the worked example with Avg first and the Guild average row last", async () => {
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent)
    expect(headers).toEqual([
      "tokens.player",
      "tokens.avg",
      "tokens.season|113",
      "tokens.season|114",
      "tokens.season|115chips.live",
    ])
    expect(within(table).getByText("tokens.outOf|28")).toBeInTheDocument()

    // C, a former player, is left out; the guild row still counts C.
    expect(rowLabels(table)).toEqual(["Achips.you", "B"])
    const [a, b] = within(table).getAllByTestId("tokens-row")
    expect(cellTexts(a!)).toEqual(["26.0", "28", "24", "12"])
    expect(cellTexts(b!)).toEqual(["20.0", "", "20", "0"])
    // Empty cells are hatched; the live column has one solid left edge, its header included.
    const bCells = within(b!).getAllByTestId("tokens-cell")
    expect(bCells[1]?.className).toContain("repeating-linear-gradient")
    expect(bCells[3]?.className).toContain("border-l-success-foreground")
    expect(bCells[2]?.className).not.toContain("border-l-success-foreground")
    expect(within(table).getByTestId("tokens-sort-2").className).toContain(
      "border-l-success-foreground"
    )

    const guildCells = within(within(table).getByTestId("tokens-guild-row"))
      .getAllByRole("cell")
      .map((cell) => cell.textContent)
    expect(guildCells).toEqual(["23.5", "25.0", "22.0", "6.0"])

    const bombs = screen.getByTestId("tokens-bombs")
    expect(within(bombs).getByText("tokens.bombsNote")).toBeInTheDocument()
    expect(cellTexts(within(bombs).getAllByTestId("tokens-row")[0]!)).toEqual([
      "2.5",
      "3",
      "2",
      "1",
    ])
  })

  it("veils the hovered cell's column, its header included", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const [a, b] = within(table).getAllByTestId("tokens-row")
    await user.hover(within(a!).getAllByTestId("tokens-cell")[1]!)

    // The column veil is an unconditional inset shadow (the row's is under `group-hover/row:`).
    const veiled = (element: Element | undefined) =>
      element?.className
        .split(" ")
        .some((name) => name.startsWith("shadow-[inset")) ?? false
    expect(veiled(within(b!).getAllByTestId("tokens-cell")[1])).toBe(true)
    expect(veiled(within(b!).getAllByTestId("tokens-cell")[2])).toBe(false)
    expect(veiled(within(table).getByTestId("tokens-sort-0"))).toBe(true)
    // Rows highlight through CSS: each row is a hover group.
    expect(a!.className).toContain("group/row")

    await user.unhover(table)
    expect(veiled(within(b!).getAllByTestId("tokens-cell")[1])).toBe(false)
  })

  it("names each cell's player, season, value and band", async () => {
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const a = within(table).getAllByTestId("tokens-row")[0]!
    const labels = within(a)
      .getAllByTestId("tokens-cell")
      .map((cell) => cell.getAttribute("aria-label"))
    expect(labels[1]).toBe(
      "tokens.cell|A|tokens.season|113|28|tokens.bandNames.above"
    )
    // Day 9 of 13: full spend would be 19, so 12 is under the warning.
    expect(labels[3]).toBe(
      "tokens.cell|A|tokens.season|115|12|tokens.bandNames.below"
    )
  })

  it("says how far the live season is in the live cell's tooltip", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const live = within(within(table).getAllByTestId("tokens-row")[0]!)
      .getAllByTestId("tokens-cell")
      .at(-1)!
    // Anywhere in the cell opens it, not only the number.
    await user.hover(live)

    expect(
      (await screen.findAllByText("tokens.soFarDay|12|9|13|19")).length
    ).toBeGreaterThan(0)
  })

  it("sorts both tables by a season, highest first, then lowest first", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    await user.click(
      within(within(table).getByTestId("tokens-sort-1")).getByRole("button")
    )
    expect(rowLabels(table)).toEqual(["Achips.you", "B"])
    expect(rowLabels(screen.getByTestId("tokens-bombs"))).toEqual([
      "Achips.you",
      "B",
    ])
    expect(within(table).getByTestId("tokens-sort-1")).toHaveAttribute(
      "aria-sort",
      "descending"
    )

    await user.click(
      within(within(table).getByTestId("tokens-sort-1")).getByRole("button")
    )
    expect(rowLabels(table)).toEqual(["B", "Achips.you"])
  })
})

describe("Tokens shell", () => {
  it("greys out Season and Filters and shows the caption, even for a season with no hits", async () => {
    renderAt("/guild/raid/tokens")

    expect(
      await screen.findByTestId("gp-seasonless-caption")
    ).toHaveTextContent("seasonless.caption")
    expect(
      within(screen.getByTestId("gp-season")).getByRole("combobox")
    ).toBeDisabled()
    expect(screen.getByTestId("gp-filters")).toBeDisabled()
    expect(screen.queryByTestId("gp-no-hits")).not.toBeInTheDocument()
    expect(await screen.findByTestId("tokens-table")).toBeInTheDocument()
  })

  it("leaves the view in the URL, so Damage reopens on it", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/damage?season=113&enc=all")
    await screen.findByTestId("gp-toolbar")

    await user.click(screen.getByRole("link", { name: "nav tokens" }))
    await screen.findByTestId("tokens-table")
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/guild/raid/tokens?season=113&enc=all"
    )

    await user.click(screen.getByRole("link", { name: "nav damage" }))
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/guild/raid/damage?season=113&enc=all"
      )
    )
  })

  it("reads the settings again on a 403 for a hidden page, which opens the first visible page", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.tokens.mockRejectedValue(
      new ApiError(403, "hidden", { issueCode: "guildRaidPageHidden" })
    )
    api.settings
      .mockResolvedValueOnce(settings())
      .mockResolvedValue(
        settings({ hiddenPages: { officers: [], members: ["tokens"] } })
      )
    renderAt("/guild/raid/tokens")

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/guild/raid/your-overview"
      )
    )
  })
})

describe("Tokens by level and state", () => {
  it("shows a Member their row and the Guild average row", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.tokens.mockResolvedValue({ ...worked(), players: [rowA] })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    expect(rowLabels(table)).toEqual(["Achips.you"])
    expect(within(table).getByTestId("tokens-guild-row")).toBeInTheDocument()
  })

  it("shows an unconfirmed member the banner and the Guild average row only", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    api.tokens.mockResolvedValue({ ...worked(), players: [] })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    expect(within(table).queryAllByTestId("tokens-row")).toHaveLength(0)
    expect(within(table).getByTestId("tokens-guild-row")).toBeInTheDocument()
    expect(screen.getByText("state.unconfirmed")).toBeInTheDocument()
    expect(screen.queryByTestId("tokens-no-row")).not.toBeInTheDocument()
  })

  it("tells a caller without a row they have no recorded hits", async () => {
    api.guild.mockResolvedValue(guild("Own"))
    api.tokens.mockResolvedValue({ ...worked(), players: [] })
    renderAt("/guild/raid/tokens")

    expect(await screen.findByTestId("tokens-no-row")).toHaveTextContent(
      "tokens.noRow"
    )
  })

  it("offers Retry when the read fails", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.tokens.mockRejectedValueOnce(new ApiError(500, "down"))
    renderAt("/guild/raid/tokens")

    await user.click(await screen.findByRole("button", { name: "state.retry" }))
    expect(await screen.findByTestId("tokens-table")).toBeInTheDocument()
  })

  it("shows the tables' skeleton while the read loads", async () => {
    api.tokens.mockReturnValue(new Promise(() => undefined))
    renderAt("/guild/raid/tokens")

    expect(await screen.findByTestId("tokens-skeleton")).toBeInTheDocument()
  })

  it("reads Tokens again when a leader refreshes the raid", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")
    await screen.findByTestId("tokens-table")
    const reads = () =>
      api.calls.filter((call) => call === "GET /api/v1/guild/raid/tokens")
        .length
    expect(reads()).toBe(1)

    await user.click(screen.getByRole("button", { name: "toolbar.refresh" }))

    await waitFor(() => expect(reads()).toBe(2))
  })

  it("shows No raid data yet when no season is stored", async () => {
    api.tokens.mockResolvedValue({
      seasons: [],
      players: [],
      guild: { cells: [], averageTokens: null, averageBombs: null },
    })
    renderAt("/guild/raid/tokens")

    expect(await screen.findByTestId("gp-no-season")).toBeInTheDocument()
  })
})

describe("Tokens personal view", () => {
  it("saves a Member's own bands, recolours, and offers the guild's bands back", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.tokens.mockResolvedValue({ ...worked(), players: [rowA] })
    renderAt("/guild/raid/tokens")

    const full = await screen.findByTestId("tokens-fullSpendAt")
    await user.click(
      within(full).getByRole("button", { name: "tokens.increase" })
    )

    await waitFor(() => expect(api.saveUserSettings).toHaveBeenCalled())
    expect(api.saveUserSettings.mock.calls[0]?.[0]).toMatchObject({
      revision: 3,
      guildRaidTokens: {
        colourBy: "Thresholds",
        fullSpendAt: 27,
        warnBelow: 23,
      },
    })
    expect(
      await screen.findByTestId("tokens-use-guild-bands")
    ).toBeInTheDocument()
    expect(screen.getByTestId("tokens-legend")).toHaveTextContent(
      "tokens.legend.above|27"
    )
  })

  it("shows the guild's bands, disabled, when personal bands are off", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockResolvedValue(
      settings({ tokens: { ...tokenSettings, allowPersonalBands: false } })
    )
    api.userSettings.mockResolvedValue(
      userSettings({ colourBy: "Thresholds", fullSpendAt: 27, warnBelow: 23 })
    )
    renderAt("/guild/raid/tokens")

    const full = await screen.findByTestId("tokens-fullSpendAt")
    const input = within(full).getByTestId("number-stepper-input")
    expect(input).toBeDisabled()
    expect(input).toHaveValue(26)
    expect(screen.getByTestId("tokens-set-by-leaders")).toBeInTheDocument()
  })

  it("saves Colour by", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    await screen.findByTestId("tokens-table")
    await user.click(screen.getByRole("radio", { name: "tokens.gradient" }))

    await waitFor(() =>
      expect(api.saveUserSettings.mock.calls[0]?.[0]).toMatchObject({
        guildRaidTokens: { colourBy: "Gradient" },
      })
    )
    expect(screen.getByTestId("tokens-legend")).toHaveTextContent(
      "tokens.legend.ramp"
    )
  })
})

describe("Tokens on mobile", () => {
  beforeEach(() => setViewportWidth(390))
  afterEach(() => setViewportWidth(1280))

  it("shows cards lowest average first, the Guild average last, and the first 8 until Show all", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    const many = Array.from({ length: 10 }, (_, index) => ({
      ...rowA,
      player: player(`P${String(index).padStart(2, "0")}`),
      averageTokens: 20 + index,
    }))
    api.tokens.mockResolvedValue({ ...worked(), players: many })
    renderAt("/guild/raid/tokens")

    const cards = await screen.findByTestId("tokens-cards")
    expect(screen.queryByTestId("tokens-table")).not.toBeInTheDocument()
    const shown = within(cards).getAllByTestId("tokens-card")
    expect(shown).toHaveLength(8)
    expect(shown[0]).toHaveTextContent("P00")
    expect(within(cards).getByTestId("tokens-guild-card")).toBeInTheDocument()
    // The live season's latest reads "so far".
    expect(shown[0]).toHaveTextContent("tokens.latest|tokens.soFar|12")

    await user.click(screen.getByTestId("tokens-show-all"))
    expect(within(cards).getAllByTestId("tokens-card")).toHaveLength(10)
    expect(screen.getByTestId("tokens-show-all")).toHaveTextContent(
      "tokens.showFirst|8"
    )
  })
})
