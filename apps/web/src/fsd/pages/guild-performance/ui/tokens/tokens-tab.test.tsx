import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidAccess,
  GuildRaidTokens,
} from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import { setTestAuth } from "@/test/auth"
import { act, render, screen, waitFor, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

const api = vi.hoisted(() => ({
  guild: vi.fn(),
  summary: vi.fn(),
  settings: vi.fn(),
  tokens: vi.fn(),
  userSettings: vi.fn(),
  saveUserSettings: vi.fn(),
  load: vi.fn(),
  calls: [] as string[],
  observedAt: "",
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock("@workspace/ui/lib/toast", () => ({ toast: toasts }))
vi.mock("@/shared/tour", () => ({ useTourPageSteps: vi.fn() }))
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
      if (call.path.endsWith("/load-history")) return api.load()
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
        detail: "Full",
        startsAt: "2026-12-02T10:00:00Z",
        endsAt: "2026-12-15T10:00:00Z",
      },
      {
        season: 114,
        final: true,
        detail: "Full",
        startsAt: null,
        endsAt: null,
      },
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

/** The column veil is an unconditional inset shadow (the row's is under `group-hover/row:`). */
const veiled = (element: Element | undefined) =>
  element?.className
    .split(" ")
    .some((name) => name.startsWith("shadow-[inset")) ?? false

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
  api.load.mockReset()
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
      "Player",
      "Avg",
      "Season 113",
      "Season 114",
      "Season 115Live",
    ])
    expect(within(table).getByText("Out of 28 per season")).toBeInTheDocument()

    // C, a former player, is left out; the guild row still counts C.
    expect(rowLabels(table)).toEqual(["AYou", "B"])
    const [a, b] = within(table).getAllByTestId("tokens-row")
    expect(cellTexts(a!)).toEqual(["26.0", "28", "24", "12"])
    expect(cellTexts(b!)).toEqual(["20.0", "", "20", "0"])
    // Empty cells are hatched; the live column has one solid left edge, its header included.
    const bCells = within(b!).getAllByTestId("tokens-cell")
    expect(bCells[1]?.className).toContain("repeating-linear-gradient")
    expect(bCells[3]?.className).toContain("border-l-success-foreground")
    expect(bCells[2]?.className).not.toContain("border-l-success-foreground")
    expect(within(table).getByTestId("tokens-sort-115").className).toContain(
      "border-l-success-foreground"
    )

    const guildCells = within(within(table).getByTestId("tokens-guild-row"))
      .getAllByRole("cell")
      .map((cell) => cell.textContent)
    expect(guildCells).toEqual(["23.5", "25.0", "22.0", "6.0"])

    const bombs = screen.getByTestId("tokens-bombs")
    expect(
      within(bombs).getByText("Uncoloured: bombs are optional")
    ).toBeInTheDocument()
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

    expect(veiled(within(b!).getAllByTestId("tokens-cell")[1])).toBe(true)
    expect(veiled(within(b!).getAllByTestId("tokens-cell")[2])).toBe(false)
    expect(veiled(within(table).getByTestId("tokens-sort-113"))).toBe(true)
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
    expect(labels[1]).toBe("A, Season 113: 28, full spend")
    // Day 9 of 13: full spend would be 19, so 12 is under the warning.
    expect(labels[3]).toBe("A, Season 115: 12, under the warning")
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
      (
        await screen.findAllByText(
          "12 so far · on day 9 of 13 full spend would be 19"
        )
      ).length
    ).toBeGreaterThan(0)
  })

  it("sorts both tables by a season, highest first, then lowest first", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    await user.click(
      within(within(table).getByTestId("tokens-sort-114")).getByRole("button")
    )
    expect(rowLabels(table)).toEqual(["AYou", "B"])
    expect(rowLabels(screen.getByTestId("tokens-bombs"))).toEqual(["AYou", "B"])
    expect(within(table).getByTestId("tokens-sort-114")).toHaveAttribute(
      "aria-sort",
      "descending"
    )

    await user.click(
      within(within(table).getByTestId("tokens-sort-114")).getByRole("button")
    )
    expect(rowLabels(table)).toEqual(["B", "AYou"])
  })

  it("sorts both tables by bombs from a Bombs header, and marks only that header", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    // Avg tokens put D before B; avg bombs put B before D.
    api.tokens.mockResolvedValue({
      ...worked(),
      players: [
        ...worked().players,
        {
          player: player("D"),
          cells: [empty, { tokens: 22, bombs: 0 }, { tokens: 0, bombs: 0 }],
          averageTokens: 22,
          averageBombs: 0,
        },
      ],
    })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const bombs = screen.getByTestId("tokens-bombs")
    await user.click(
      within(within(bombs).getByTestId("tokens-sort-avg")).getByRole("button")
    )

    expect(rowLabels(bombs)).toEqual(["AYou", "B", "D"])
    expect(rowLabels(table)).toEqual(["AYou", "B", "D"])
    expect(within(bombs).getByTestId("tokens-sort-avg")).toHaveAttribute(
      "aria-sort",
      "descending"
    )
    expect(within(table).getByTestId("tokens-sort-avg")).not.toHaveAttribute(
      "aria-sort"
    )

    await user.click(
      within(within(table).getByTestId("tokens-sort-avg")).getByRole("button")
    )
    expect(rowLabels(table)).toEqual(["AYou", "D", "B"])
  })

  it("moves the column veil to a header the pointer enters", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const a = within(table).getAllByTestId("tokens-row")[0]!
    await user.hover(within(a).getAllByTestId("tokens-cell")[1]!)
    await user.hover(within(table).getByTestId("tokens-sort-114"))

    expect(veiled(within(a).getAllByTestId("tokens-cell")[2])).toBe(true)
    expect(veiled(within(a).getAllByTestId("tokens-cell")[1])).toBe(false)

    await user.hover(
      within(table).getByRole("columnheader", { name: "Player" })
    )
    expect(veiled(within(a).getAllByTestId("tokens-cell")[2])).toBe(false)
  })

  it("opens the live cell's explanation from the keyboard", async () => {
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    const cells = within(
      within(table).getAllByTestId("tokens-row")[0]!
    ).getAllByTestId("tokens-cell")
    const live = cells.at(-1)!
    // Only a cell with an explanation is a tab stop.
    expect(live).toHaveAttribute("tabindex", "0")
    expect(cells[1]).not.toHaveAttribute("tabindex")

    act(() => live.focus())

    expect(
      (
        await screen.findAllByText(
          "12 so far · on day 9 of 13 full spend would be 19"
        )
      ).length
    ).toBeGreaterThan(0)
  })
})

describe("Tokens shell", () => {
  it("greys out Season and Filters and shows the caption, even for a season with no hits", async () => {
    renderAt("/guild/raid/tokens")

    expect(
      await screen.findByTestId("gp-seasonless-caption")
    ).toHaveTextContent("Tokens covers the last 12 seasons and ignores filters")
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

describe("Tokens hidden while open", () => {
  it("offers Retry when reading the settings again fails", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.tokens.mockRejectedValue(
      new ApiError(403, "hidden", { issueCode: "guildRaidPageHidden" })
    )
    api.settings
      .mockResolvedValueOnce(settings())
      .mockRejectedValue(new ApiError(500, "down"))
    renderAt("/guild/raid/tokens")

    const retry = await screen.findByRole("button", { name: "Retry" })
    expect(screen.queryByTestId("tokens-skeleton")).not.toBeInTheDocument()

    api.settings.mockResolvedValue(settings())
    api.tokens.mockResolvedValue(worked())
    await user.click(retry)
    expect(await screen.findByTestId("tokens-table")).toBeInTheDocument()
  })
})

describe("Tokens by level and state", () => {
  it("shows a Member their row and the Guild average row", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.tokens.mockResolvedValue({ ...worked(), players: [rowA] })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    expect(rowLabels(table)).toEqual(["AYou"])
    expect(within(table).getByTestId("tokens-guild-row")).toBeInTheDocument()
  })

  it("shows an unconfirmed member the banner and the Guild average row only", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    api.tokens.mockResolvedValue({ ...worked(), players: [] })
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    expect(within(table).queryAllByTestId("tokens-row")).toHaveLength(0)
    expect(within(table).getByTestId("tokens-guild-row")).toBeInTheDocument()
    expect(
      screen.getByText(/Waiting for a leader to confirm your account/)
    ).toBeInTheDocument()
    expect(screen.queryByTestId("tokens-no-row")).not.toBeInTheDocument()
  })

  it("tells a caller without a row they have no recorded hits", async () => {
    api.guild.mockResolvedValue(guild("Own"))
    api.tokens.mockResolvedValue({ ...worked(), players: [] })
    renderAt("/guild/raid/tokens")

    expect(await screen.findByTestId("tokens-no-row")).toHaveTextContent(
      "You have no recorded raid hits in these seasons"
    )
  })

  it("offers Retry when the read fails", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.tokens.mockRejectedValueOnce(new ApiError(500, "down"))
    renderAt("/guild/raid/tokens")

    await user.click(await screen.findByRole("button", { name: "Retry" }))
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

    await user.click(screen.getByRole("button", { name: "Refresh raid data" }))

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
    await user.click(within(full).getByRole("button", { name: "Raise" }))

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
      await screen.findByRole("button", { name: "Use the guild's bands" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("tokens-legend")).toHaveTextContent("27+")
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
    expect(screen.getByText("Set by your guild's leaders")).toBeInTheDocument()
  })

  it("saves Colour by", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    renderAt("/guild/raid/tokens")

    await screen.findByTestId("tokens-table")
    await user.click(screen.getByRole("radio", { name: "Gradient" }))

    await waitFor(() =>
      expect(api.saveUserSettings.mock.calls[0]?.[0]).toMatchObject({
        guildRaidTokens: { colourBy: "Gradient" },
      })
    )
    expect(screen.getByTestId("tokens-legend")).toHaveTextContent(
      "Season low → high"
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
      // 20, 27, 24, 21, 28, 25, 22, 29, 26, 23: lowest, highest and name orders all differ.
      averageTokens: 20 + ((index * 7) % 10),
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
    expect(shown[0]).toHaveTextContent("latest 12 so far")
    expect(shown[1]).toHaveTextContent("P03")

    await user.click(
      screen.getByRole("button", { name: "Show all 10 players" })
    )
    expect(within(cards).getAllByTestId("tokens-card")).toHaveLength(10)

    await user.click(screen.getByRole("button", { name: "Show the first 8" }))
    expect(within(cards).getAllByTestId("tokens-card")).toHaveLength(8)
  })

  it("sorts the cards highest average first, or by name", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    const many = Array.from({ length: 4 }, (_, index) => ({
      ...rowA,
      player: player(`P${String(index)}`),
      averageTokens: [22, 20, 23, 21][index]!,
    }))
    api.tokens.mockResolvedValue({ ...worked(), players: many })
    renderAt("/guild/raid/tokens")
    const cards = await screen.findByTestId("tokens-cards")
    const names = () =>
      within(cards)
        .getAllByTestId("tokens-card")
        .map((card) => within(card).getByText(/^P\d$/).textContent)
    expect(names()).toEqual(["P1", "P3", "P0", "P2"])

    await user.click(screen.getByRole("combobox", { name: "Sort" }))
    await user.click(
      await screen.findByRole("option", { name: "Highest average first" })
    )
    expect(names()).toEqual(["P2", "P0", "P3", "P1"])

    await user.click(screen.getByRole("combobox", { name: "Sort" }))
    await user.click(await screen.findByRole("option", { name: "Name" }))
    expect(names()).toEqual(["P0", "P1", "P2", "P3"])
  })
})

const seasonRef = (
  number: number,
  detail: "Full" | "Summary" | "NotLoaded"
) => ({
  season: number,
  final: number !== 115,
  detail,
  startsAt: null,
  endsAt: null,
})
/** `count` seasons from 115 down. */
const listed = (count: number) =>
  Array.from({ length: count }, (_, index) => 115 - index)
const seasonHeaders = (table: HTMLElement) =>
  within(table)
    .getAllByRole("columnheader")
    .map((header) => header.textContent)
    .filter((text) => text.startsWith("Season "))

describe("Tokens loads older seasons", () => {
  // Stored 115 (live) and 114; 113 down to 104 can be loaded. The load-history request stores them.
  let stored: number[]
  const history = (count = 12) => ({
    ...summary(),
    season: 115,
    seasons: listed(count).map((number) =>
      seasonRef(
        number,
        number >= 114
          ? "Full"
          : stored.includes(number)
            ? "Summary"
            : "NotLoaded"
      )
    ),
  })
  const tokensRead = (): GuildRaidTokens => {
    const numbers = [...stored, 114, 115].toSorted((a, b) => a - b)
    return {
      seasons: numbers.map((number) => season(number, number !== 115)),
      players: [
        {
          player: player("A", true),
          cells: numbers.map(() => ({ tokens: 20, bombs: 1 })),
          averageTokens: 20,
          averageBombs: 1,
        },
      ],
      guild: {
        cells: numbers.map(() => ({ tokens: 20, bombs: 1 })),
        averageTokens: 20,
        averageBombs: 1,
      },
    }
  }
  /** Stores `numbers`, then answers as the API does, stopping at `failedAt` when given. */
  const loadHistory =
    (numbers: number[], failedAt: number | null = null) =>
    () => {
      stored.push(...numbers)
      return Promise.resolve({
        loaded: numbers,
        notFound: [],
        failedAt,
        failureIssueCode: failedAt === null ? null : "tacticusUnreachable",
      })
    }
  const all = [113, 112, 111, 110, 109, 108, 107, 106, 105, 104]

  beforeEach(() => {
    stored = []
    api.summary.mockImplementation(() => Promise.resolve(history()))
    api.tokens.mockImplementation(() => Promise.resolve(tokensRead()))
  })

  it("loads the missing seasons in one request, then shows 12 seasons", async () => {
    api.load.mockImplementation(loadHistory(all))
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    await waitFor(() => expect(seasonHeaders(table)).toHaveLength(12))
    expect(api.load).toHaveBeenCalledTimes(1)
    expect(
      within(table).queryByTestId("tokens-pending-column")
    ).not.toBeInTheDocument()
  })

  it("shows the seasons still loading as busy placeholder columns", async () => {
    api.load.mockReturnValue(new Promise(() => {}))
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    await waitFor(() =>
      expect(
        within(table).getAllByTestId("tokens-pending-column")
      ).toHaveLength(10)
    )
    const [oldest] = within(table).getAllByTestId("tokens-pending-column")
    expect(oldest).toHaveAttribute("aria-busy", "true")
    expect(oldest).toHaveTextContent("Season 104")
    expect(api.load).toHaveBeenCalledTimes(1)
  })

  it("puts the seasons still loading among the stored ones by number", async () => {
    // 110 was loaded on its own from the season switcher: the newer and older seasons around it are loading.
    stored = [110]
    api.load.mockReturnValue(new Promise(() => {}))
    renderAt("/guild/raid/tokens")

    const table = await screen.findByTestId("tokens-table")
    await waitFor(() =>
      expect(
        within(table).getAllByTestId("tokens-pending-column")
      ).toHaveLength(9)
    )
    expect(seasonHeaders(table)).toEqual([
      ...[104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114].map(
        (number) => `Season ${number}`
      ),
      "Season 115Live",
    ])
  })

  it("keeps what loaded, drops the placeholders and offers Retry when a season fails", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.load.mockImplementationOnce(loadHistory([113, 112], 111))
    renderAt("/guild/raid/tokens")

    const failed = await screen.findByTestId("tokens-older-failed")
    expect(failed).toHaveTextContent("Couldn't load older seasons")
    const table = screen.getByTestId("tokens-table")
    await waitFor(() =>
      expect(seasonHeaders(table)).toEqual([
        "Season 112",
        "Season 113",
        "Season 114",
        "Season 115Live",
      ])
    )
    expect(
      within(table).queryByTestId("tokens-pending-column")
    ).not.toBeInTheDocument()

    api.load.mockImplementationOnce(loadHistory(all.slice(2)))
    await user.click(within(failed).getByRole("button", { name: "Retry" }))
    await waitFor(() => expect(seasonHeaders(table)).toHaveLength(12))
    expect(api.load).toHaveBeenCalledTimes(2)
    expect(screen.queryByTestId("tokens-older-failed")).not.toBeInTheDocument()
  })

  it("sends no load when the guild has 12 stored seasons", async () => {
    stored = listed(12).filter((number) => number < 114)
    api.summary.mockImplementation(() => Promise.resolve(history(13)))
    renderAt("/guild/raid/tokens")

    await screen.findByTestId("tokens-table")
    await waitFor(() =>
      expect(api.calls).toContain("GET /api/v1/guild/raid/tokens")
    )
    expect(api.load).not.toHaveBeenCalled()
  })

  describe("on mobile", () => {
    beforeEach(() => setViewportWidth(390))
    afterEach(() => setViewportWidth(1280))

    it("shows placeholder spark-bars where the card has room", async () => {
      api.load.mockReturnValue(new Promise(() => {}))
      renderAt("/guild/raid/tokens")

      const card = (await screen.findAllByTestId("tokens-card")).at(0)
      if (!card) throw new Error("No card")
      // Two stored seasons leave room for four of the ten pending ones.
      await waitFor(() =>
        expect(
          within(card).getAllByTestId("tokens-spark-pending")
        ).toHaveLength(4)
      )
    })

    it("offers Retry above the cards when the request fails", async () => {
      api.load.mockRejectedValue(new ApiError(429, "too many"))
      renderAt("/guild/raid/tokens")

      expect(
        await screen.findByTestId("tokens-older-failed")
      ).toBeInTheDocument()
      expect(screen.getByTestId("tokens-cards")).toBeInTheDocument()
      expect(
        screen.queryByTestId("tokens-spark-pending")
      ).not.toBeInTheDocument()
    })
  })
})
