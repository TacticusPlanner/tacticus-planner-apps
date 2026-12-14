import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidAccess,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import { render, screen, waitFor, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

const api = vi.hoisted(() => ({
  guild: vi.fn(),
  summary: vi.fn(),
  hits: vi.fn(),
  settings: vi.fn(),
  load: vi.fn(),
  calls: [] as string[],
  observedAt: "2026-11-28T10:00:00Z",
}))
const toasts = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))

vi.mock("@workspace/ui/lib/toast", () => ({ toast: toasts }))

vi.mock("@/shared/tour", () => ({ useTourPageSteps: vi.fn() }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      (options && "count" in options
        ? `${key}:${String(options.count)}`
        : key) +
      (options && "average" in options ? `|${String(options.average)}` : "") +
      (options && "column" in options ? `|${String(options.column)}` : ""),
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
      if (call.path.endsWith("/summary")) return api.summary(call.params)
      if (call.path.endsWith("/hits")) return api.hits(call.params)
      if (call.path.endsWith("/load")) return api.load(call.params)
      if (call.path === "/api/v1/guild/raid/settings") return api.settings()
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

import { GuildPerformanceLayout } from "./guild-performance-layout"
import { DamageTab } from "./damage/damage-tab"
import { LeaderboardTab } from "./leaderboard/leaderboard-tab"
import { LoopsTab } from "./loops/loops-tab"
import { GuildRaidLanding } from "./guild-raid-landing"
import { PerformanceTab } from "./performance/performance-tab"
import { YourOverviewTab } from "./your-overview/your-overview-tab"

const me = { playerId: "p-me", label: "Kaela", isCaller: true, isFormer: false }
const varro = {
  playerId: "p-2",
  label: "Varro",
  isCaller: false,
  isFormer: false,
}

function guild(
  access: GuildRaidAccess,
  leader = false,
  role: string = leader ? "Leader" : "Member"
) {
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

const magnus: NonNullable<GuildRaidSummary["enemies"]>[number] = {
  unitSetId: "guildBossAvatarMagnus",
  difficulty: "Legendary",
  encounterType: "Boss",
  bossId: "guildBossAvatarMagnus",
  set: 2,
  encounterIndex: 0,
  hits: 38,
  players: 12,
  averageDamage: 1_420_000,
  maxDamage: 3_100_000,
  topHits: [
    { damage: 3_100_000, units: null, player: null },
    { damage: 2_480_000, units: [], player: varro },
    { damage: 2_480_000, units: [], player: me },
  ],
}

function summary(overrides: Partial<GuildRaidSummary> = {}): GuildRaidSummary {
  return {
    season: 114,
    seasons: [
      {
        season: 114,
        final: false,
        detail: "Full",
        startsAt: null,
        endsAt: null,
      },
      {
        season: 113,
        final: true,
        detail: "Full",
        startsAt: null,
        endsAt: null,
      },
    ],
    filter: {
      bosses: [{ bossId: "guildBossAvatarMagnus", difficulty: "Legendary" }],
      automatic: true,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
    },
    availableBosses: [
      { bossId: "guildBossAvatarMagnus", difficulty: "Legendary", set: 2 },
    ],
    totals: {
      battleDamage: 412_630_000,
      battleHits: 386,
      bombs: 61,
      mainBossKills: 11,
    },
    overall: {
      hits: 38,
      players: 12,
      averageDamage: 1_420_000,
      maxDamage: 3_100_000,
      topHits: magnus.topHits,
    },
    enemies: [magnus],
    loops: [
      {
        loop: 1,
        unitSetId: "guildBossAvatarMagnus",
        difficulty: "Legendary",
        set: 2,
        bossHits: 6,
        leftPrimeHits: 2,
        rightPrimeHits: 1,
        bossOutcome: "Killed",
        leftPrimeOutcome: "Killed",
        rightPrimeOutcome: "Skipped",
        bombs: 1,
        members: 3,
        bossRemainingHp: 0,
        bossMaximumHp: 37_500_000,
        firstHitAt: "2026-11-20T10:00:00Z",
        lastHitAt: "2026-11-21T10:00:00Z",
      },
    ],
    comps: [],
    players: [
      {
        player: me,
        hits: 4,
        damage: 6_000_000,
        averageDamage: 1_500_000,
        maxDamage: 2_480_000,
        pi: 1.05,
        enemies: [
          {
            unitSetId: "guildBossAvatarMagnus",
            difficulty: "Legendary",
            set: 2,
            encounterIndex: 0,
            hits: 4,
            averageDamage: 1_500_000,
            maxDamage: 2_480_000,
            pi: 1.05,
          },
        ],
      },
    ],
    ...overrides,
  } as GuildRaidSummary
}

/** Live 115, full 114, summarised 113 and loadable 112 and 111; `loaded` stores 112 as a summary. */
const seasonRef = (
  season: number,
  detail: "Full" | "Summary" | "NotLoaded",
  final = true
) => ({ season, final, detail, startsAt: null, endsAt: null })

function history(loaded = false): GuildRaidSummary["seasons"] {
  return [
    seasonRef(115, "Full", false),
    seasonRef(114, "Full"),
    seasonRef(113, "Summary"),
    seasonRef(112, loaded ? "Summary" : "NotLoaded"),
    seasonRef(111, "NotLoaded"),
  ]
}

type SummaryParams = { path: { season: string } }

const notFound = () =>
  new ApiError(404, "not found", { issueCode: "guildRaidSeasonNotFound" })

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
    revision: 0,
    updatedAt: null,
    updatedBy: null,
    ...overrides,
  }
}

const hit = (player: typeof me, damage: number) => ({
  player,
  tier: 3,
  set: 2,
  encounterIndex: 0,
  encounterType: "Boss",
  unitSetId: "guildBossAvatarMagnus",
  progressionIndex: 3,
  difficulty: "Legendary",
  damageDealt: damage,
  damageType: "Battle",
  remainingHp: 18_720_000,
  maximumHp: 31_000_000,
  startedAt: null,
  completedAt: "2026-11-27T14:05:00Z",
  units: [],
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
          <Route element={<LeaderboardTab />} path="leaderboard" />
          <Route element={<LoopsTab />} path="loops" />
          <Route element={<PerformanceTab />} path="performance" />
          <Route element={<YourOverviewTab />} path="your-overview" />
          <Route element={null} path="*" />
          <Route element={<GuildRaidLanding />} index />
        </Route>
        <Route element={<p>guild onboarding</p>} path="/guild" />
      </Routes>
      <Location />
      {/* Stands in for the nav links, which carry no query. */}
      <Link to="/guild/raid/loops">nav loops</Link>
      <Link to="/guild/raid/damage">nav damage</Link>
    </MemoryRouter>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  api.calls.length = 0
  toasts.success.mockReset()
  toasts.error.mockReset()
  toasts.info.mockReset()
  api.load.mockReset()
  api.guild.mockReset()
  api.summary.mockReset().mockResolvedValue(summary())
  api.settings.mockReset().mockResolvedValue(settings())
  api.hits.mockReset().mockResolvedValue({
    season: 114,
    filter: summary().filter,
    hits: [hit(me, 2_104_000)],
  })
})

describe("Guild Performance shell", () => {
  it("shows a Whole guild leader the toolbar with Refresh and every name", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid/damage")

    expect(
      await screen.findByText("access.title.wholeGuild")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "toolbar.refresh" })
    ).toBeInTheDocument()
    expect(await screen.findByTestId("gp-dmg-totals")).toBeInTheDocument()
    expect(api.calls).toContain(
      "GET /api/v1/guild/raid/seasons/{season}/summary"
    )
    expect(api.summary.mock.calls[0]?.[0]).toMatchObject({
      path: { season: "latest" },
    })
  })

  it("redirects an unknown tab to Damage and keeps the query", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/nope?enc=all")

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/guild/raid/damage?enc=all"
      )
    )
  })

  it("keeps the filters when a nav link opens another page", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage?enc=all&kills=1")
    await screen.findByTestId("gp-dmg-totals")

    await userEvent.click(screen.getByRole("link", { name: "nav loops" }))

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/guild/raid/loops?enc=all&kills=1"
      )
    )
  })

  it("keeps a reset to the defaults on the same page", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage?bosses=")

    await userEvent.click(
      await screen.findByRole("button", { name: "state.resetToDefault" })
    )

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/damage"
      )
    )
  })

  it("sends an unregistered caller to the guild onboarding", async () => {
    api.guild.mockResolvedValue({ state: "unregistered", guild: null })
    renderAt("/guild/raid/damage")

    expect(await screen.findByText("guild onboarding")).toBeInTheDocument()
  })

  it("shows No access without reading raid data", async () => {
    api.guild.mockResolvedValue(guild("None"))
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-no-access")).toBeInTheDocument()
    expect(api.summary).not.toHaveBeenCalled()
  })

  it("explains an empty guild when no season is stored", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.summary.mockRejectedValue(
      new ApiError(404, "none", { issueCode: "guildRaidSeasonNotFound" })
    )
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-no-season")).toBeInTheDocument()
  })

  it("says a season has no hits yet instead of showing empty pages", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.summary.mockResolvedValue(
      summary({
        filter: { ...summary().filter, bosses: [] },
        availableBosses: [],
      })
    )
    renderAt("/guild/raid/leaderboard")

    expect(await screen.findByTestId("gp-no-hits")).toHaveTextContent(
      "state.noHits.title"
    )
    // The toolbar stays, so another season can be picked.
    expect(screen.getByTestId("guild-performance")).toBeInTheDocument()
  })

  it("keeps the confirmation warning above a season without hits", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    api.summary.mockResolvedValue(
      summary({
        filter: { ...summary().filter, bosses: [] },
        availableBosses: [],
      })
    )
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-no-hits")).toBeInTheDocument()
    expect(screen.getByTestId("gp-unconfirmed")).toBeInTheDocument()
  })

  it("asks to reset when no boss is picked", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage?bosses=")

    expect(await screen.findByTestId("gp-no-boss")).toBeInTheDocument()
  })
})

describe("Damage by level", () => {
  it("shows a member their own hits and the hidden count, without a player pick", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/damage?encounter=guildBossAvatarMagnus:Legendary")

    expect(
      await screen.findByText("guildPerformance:damage.hiddenHits:37")
    ).toBeInTheDocument()
    // No player filter: the list is the member's own hits.
    expect(
      screen.queryByRole("button", {
        name: "hitFilters.filterBy|hitFilters.column.player",
      })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "toolbar.refresh" })
    ).not.toBeInTheDocument()
    // The best hit is another member's: unnamed.
    expect(
      within(screen.getByText("damage.bestHit").parentElement!).getByText(
        "damage.guildmate"
      )
    ).toBeInTheDocument()
  })

  it("tells an unconfirmed member their hits come after confirmation", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-unconfirmed")).toBeInTheDocument()
    expect(
      screen.getByText("guildPerformance:damage.confirmToSee")
    ).toBeInTheDocument()
    expect(api.hits).not.toHaveBeenCalled()
  })

  it("shows Own hits only its own figures against the guild average, without totals", async () => {
    api.guild.mockResolvedValue(guild("Own"))
    api.summary.mockResolvedValue(
      summary({
        totals: null,
        loops: null,
        comps: null,
        overall: {
          hits: null,
          players: null,
          averageDamage: 1_420_000,
          maxDamage: null,
          topHits: null,
        },
        enemies: [
          {
            ...magnus,
            hits: null,
            players: null,
            maxDamage: null,
            topHits: null,
          },
        ],
      })
    )
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-own-only")).toBeInTheDocument()
    expect(screen.queryByTestId("gp-dmg-totals")).not.toBeInTheDocument()
    expect(
      screen.getByText("guildPerformance:damage.stat.yourHits")
    ).toBeInTheDocument()
  })
})

describe("Leaderboard and Loops", () => {
  it("unnames others below Whole guild, shares tied places and names the caller", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/leaderboard")

    const card = await screen.findByTestId("gp-lb-card")
    expect(
      within(card).getAllByText("guildPerformance:damage.guildmate")
    ).toHaveLength(2)
    expect(within(card).getByText("Kaela")).toBeInTheDocument()
    expect(within(card).getAllByLabelText("placement.label")).toHaveLength(3)
    expect(within(card).getByText("team.hidden")).toBeInTheDocument()
    // The header gives the guild average; the rows already show the best hits.
    expect(
      within(card).getByText(/guildPerformance:leaderboard\.avg/)
    ).toBeInTheDocument()
  })

  it("drops the caller's highlights when Highlight me is off", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/leaderboard")

    const card = await screen.findByTestId("gp-lb-card")
    expect(within(card).getByText("chips.you")).toBeInTheDocument()

    // A saved preference: in the page's Settings dialog (ui-style-guide rule 3).
    await userEvent.click(
      screen.getByRole("button", { name: "settings.label" })
    )
    const highlight = await screen.findByRole("switch", {
      name: "settings.highlightMe",
    })
    await userEvent.click(highlight)

    expect(within(card).queryByText("chips.you")).not.toBeInTheDocument()
    expect(within(card).getByText("Kaela")).toBeInTheDocument()

    // The choice is remembered on the device: put it back for the other tests.
    await userEvent.click(highlight)
    expect(within(card).getByText("chips.you")).toBeInTheDocument()
  })

  it("names others below Whole guild when the guild shows names", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockResolvedValue(
      settings({ privacy: { teamMinimumPlayers: 3, showNames: true } })
    )
    renderAt("/guild/raid/leaderboard")

    const card = await screen.findByTestId("gp-lb-card")
    expect(within(card).getByText("Varro")).toBeInTheDocument()
    // A hit the API left unnamed still reads Guildmate.
    expect(
      within(card).getAllByText("guildPerformance:damage.guildmate")
    ).toHaveLength(1)
  })

  it("shows loop cards with outcomes for a member, and the note at Own hits only", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    const { unmount } = renderAt("/guild/raid/loops")

    expect(await screen.findByTestId("gp-loops-card")).toBeInTheDocument()
    expect(
      screen.getAllByRole("img", { name: "outcome.Skipped" }).length
    ).toBeGreaterThan(1)
    unmount()

    api.guild.mockResolvedValue(guild("Own"))
    api.summary.mockResolvedValue(summary({ loops: null, totals: null }))
    renderAt("/guild/raid/loops")
    expect(await screen.findByTestId("gp-own-only")).toBeInTheDocument()
  })
})

describe("Damage scenarios", () => {
  it("copies the season summary and says so, or says it could not", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    api.guild.mockResolvedValue(guild("WholeGuild", false, "Officer"))
    renderAt("/guild/raid/damage")

    await userEvent.click(
      await screen.findByRole("button", {
        name: "guildPerformance:damage.copy",
      })
    )
    await waitFor(() =>
      expect(toasts.success).toHaveBeenCalledWith(
        "guildPerformance:damage.copied"
      )
    )
    expect(writeText).toHaveBeenCalledOnce()

    writeText.mockRejectedValue(new Error("denied"))
    await userEvent.click(
      screen.getByRole("button", { name: "guildPerformance:damage.copy" })
    )
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        "guildPerformance:damage.copyFailed"
      )
    )
  })

  it("adds a Target column when the hits cover more than one encounter", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [
        hit(me, 2_104_000),
        { ...hit(varro, 1_200_000), encounterIndex: 1 },
      ],
    })
    renderAt("/guild/raid/damage")

    const table = await screen.findByTestId("gp-dmg-hits")
    expect(
      await within(table).findByRole("columnheader", {
        name: "damage.col.target",
      })
    ).toBeInTheDocument()
  })

  it("leaves the Target column out for one encounter", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage")

    const table = await screen.findByTestId("gp-dmg-hits")
    await within(table).findByRole("columnheader", {
      name: "damage.col.player",
    })
    expect(
      within(table).queryByRole("columnheader", { name: "damage.col.target" })
    ).not.toBeInTheDocument()
  })

  it("heads every encounter as All encounters, and a combination of targets with their icons", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    const prime = { ...magnus, encounterIndex: 1, unitSetId: "guildBossLeft" }
    const mythic = { ...magnus, difficulty: "Mythic" as const, set: 0 }
    api.summary.mockResolvedValue(summary({ enemies: [magnus, prime, mythic] }))
    const { unmount } = renderAt("/guild/raid/damage")

    expect(
      await screen.findByText("guildPerformance:damage.encountersCaption:3")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", {
        name: "guildPerformance:damage.allEncounters",
      })
    ).toBeInTheDocument()
    expect(screen.queryByTestId("gp-dmg-stack")).not.toBeInTheDocument()
    unmount()

    renderAt("/guild/raid/damage?ht=Legendary:2:0,Mythic:0:0")
    expect(
      within(await screen.findByTestId("gp-dmg-stack")).getAllByRole("img")
    ).toHaveLength(2)
  })

  it("shows the encounter's own figures when the Target filter picks one", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage?ht=Legendary:2:0")

    // The detail's caption ("Legendary 3 · Boss") shows only for one encounter.
    expect(
      await screen.findByText("guildPerformance:damage.detailCaption")
    ).toBeInTheDocument()
    // One encounter: no Target column (the encounters stack shows for a combination only).
    expect(screen.queryByTestId("gp-dmg-stack")).not.toBeInTheDocument()
  })

  it("tells a member they have not hit the selected encounter", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    const own = summary().players![0]!
    api.summary.mockResolvedValue(
      summary({ players: [{ ...own, hits: 0, enemies: [] }] })
    )
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [],
    })
    renderAt("/guild/raid/damage?encounter=guildBossAvatarMagnus:Legendary")

    expect(
      await screen.findByText("guildPerformance:damage.notHitYet")
    ).toBeInTheDocument()
  })
})

describe("Leaderboard and Loops scenarios", () => {
  it("jumps to a boss's card from its chip on mobile", async () => {
    setViewportWidth(390)
    const scrollIntoView = vi.fn()
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(
      scrollIntoView
    )
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.summary.mockResolvedValue(
      summary({
        enemies: [
          magnus,
          {
            ...magnus,
            unitSetId: "guildBossAvatarMortarion",
            bossId: "guildBossAvatarMortarion",
            set: 3,
          },
        ],
      })
    )
    renderAt("/guild/raid/leaderboard")

    const chips = await screen.findByTestId("gp-mobile-lb-jump")
    await userEvent.click(within(chips).getAllByRole("button")[1]!)
    expect(scrollIntoView).toHaveBeenCalledOnce()
  })

  it("opens a boss's loop breakdown from its card header", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/loops")

    const card = await screen.findByTestId("gp-loops-card")
    await userEvent.click(within(card).getAllByRole("button")[0]!)
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("stacks the cards on mobile, with the metric and no bar scale", async () => {
    setViewportWidth(390)
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/loops")

    expect(await screen.findByTestId("gp-loops-card")).toBeInTheDocument()
    expect(screen.getByTestId("gp-loops-metric")).toBeInTheDocument()
    expect(screen.queryByTestId("gp-loops-scale")).not.toBeInTheDocument()
  })
})

describe("Shell scenarios", () => {
  it("lists the live season, then the final one, with the live one picked", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/damage")

    await screen.findByTestId("gp-dmg-totals")
    await userEvent.click(
      screen.getByRole("combobox", { name: "toolbar.season" })
    )
    const options = await screen.findAllByRole("option")
    expect(options.map((option) => option.textContent)).toEqual([
      "toolbar.seasonLive",
      "toolbar.seasonFinal",
    ])
    expect(options[0]).toHaveAttribute("aria-selected", "true")
  })

  it("marks only the newest season live while an ended one is not final yet", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.summary.mockResolvedValue(
      summary({
        seasons: [
          {
            season: 115,
            final: false,
            detail: "Full",
            startsAt: null,
            endsAt: null,
          },
          {
            season: 114,
            final: false,
            detail: "Full",
            startsAt: null,
            endsAt: null,
          },
          {
            season: 113,
            final: true,
            detail: "Full",
            startsAt: null,
            endsAt: null,
          },
        ],
      })
    )
    renderAt("/guild/raid/damage")

    await screen.findByTestId("gp-dmg-totals")
    await userEvent.click(
      screen.getByRole("combobox", { name: "toolbar.season" })
    )
    const options = await screen.findAllByRole("option")
    expect(options.map((option) => option.textContent)).toEqual([
      "toolbar.seasonLive",
      "toolbar.seasonEnded",
      "toolbar.seasonFinal",
    ])
  })

  it("labels summarised and loadable seasons", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.summary.mockResolvedValue(summary({ season: 115, seasons: history() }))
    renderAt("/guild/raid/damage")

    await screen.findByTestId("gp-dmg-totals")
    await userEvent.click(
      screen.getByRole("combobox", { name: "toolbar.season" })
    )
    const options = await screen.findAllByRole("option")
    expect(options.map((option) => option.textContent)).toEqual([
      "toolbar.seasonLive",
      "toolbar.seasonFinal",
      "toolbar.seasonSummary",
      "toolbar.seasonNotLoaded",
      "toolbar.seasonNotLoaded",
    ])
  })

  describe("loading an older season", () => {
    // Season 112 is stored once its load succeeds.
    let loaded: boolean
    beforeEach(() => {
      loaded = false
      api.guild.mockResolvedValue(guild("WholeGuild"))
      api.summary.mockImplementation((params: SummaryParams) => {
        const asked = params.path.season
        const seasons = history(loaded)
        if (asked === "112") {
          return loaded
            ? Promise.resolve(summary({ season: 112, seasons }))
            : Promise.reject(notFound())
        }
        return Promise.resolve(summary({ season: 115, seasons }))
      })
    })
    const succeed = () => {
      loaded = true
      return {
        season: 112,
        final: true,
        detail: "Summary",
        startsAt: null,
        endsAt: null,
      }
    }

    it("shows the load in the body, then opens the season", async () => {
      let finish: (() => void) | undefined
      api.load.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () => resolve(succeed())
          })
      )
      renderAt("/guild/raid/damage")

      await choose112()

      expect(await screen.findByTestId("gp-season-loading")).toHaveTextContent(
        "state.seasonLoading"
      )
      expect(api.load).toHaveBeenCalledWith({ path: { season: 112 } })
      // Not in the URL before it loads.
      expect(screen.getByTestId("location")).toHaveTextContent(
        /^\/guild\/raid\/damage$/
      )
      finish?.()
      await waitFor(() =>
        expect(screen.getByTestId("location")).toHaveTextContent(
          "/guild/raid/damage?season=112"
        )
      )
      expect(screen.queryByTestId("gp-season-loading")).not.toBeInTheDocument()
    })

    it("keeps a filter changed while the season loads", async () => {
      let finish: (() => void) | undefined
      api.load.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () => resolve(succeed())
          })
      )
      renderAt("/guild/raid/damage")

      await choose112()
      await screen.findByTestId("gp-season-loading")
      await userEvent.click(
        screen.getByRole("button", { name: "filtersControl.button" })
      )
      await userEvent.click(
        await screen.findByRole("radio", { name: "filters.encounter.All" })
      )
      await waitFor(() =>
        expect(screen.getByTestId("location")).toHaveTextContent(
          "/guild/raid/damage?enc=all"
        )
      )
      finish?.()

      await waitFor(() =>
        expect(screen.getByTestId("location")).toHaveTextContent(
          "/guild/raid/damage?season=112&enc=all"
        )
      )
    })

    it("says a season no longer served is unavailable and stays on the open one", async () => {
      api.load.mockRejectedValue(notFound())
      renderAt("/guild/raid/damage")

      await choose112()

      await waitFor(() =>
        expect(toasts.info).toHaveBeenCalledWith("state.seasonUnavailable")
      )
      expect(screen.getByTestId("location")).toHaveTextContent(
        /^\/guild\/raid\/damage$/
      )
      // The season list is read again.
      await waitFor(() =>
        expect(
          api.calls.filter((call) => call.endsWith("/summary")).length
        ).toBeGreaterThan(1)
      )
      expect(await screen.findByTestId("gp-dmg-totals")).toBeInTheDocument()
    })

    it("offers Retry after any other failure, and the retry opens the season", async () => {
      api.load
        .mockRejectedValueOnce(new ApiError(503, "unavailable"))
        .mockImplementation(() => Promise.resolve(succeed()))
      renderAt("/guild/raid/damage")

      await choose112()

      const failure = await screen.findByTestId("gp-load-error")
      expect(failure).toHaveTextContent("state.failure.title")
      await userEvent.click(
        within(failure).getByRole("button", { name: "state.retry" })
      )
      await waitFor(() =>
        expect(screen.getByTestId("location")).toHaveTextContent(
          "/guild/raid/damage?season=112"
        )
      )
      expect(api.load).toHaveBeenCalledTimes(2)
    })

    it("loads a not-loaded season a link names, as if chosen", async () => {
      api.load.mockImplementation(() => Promise.resolve(succeed()))
      renderAt("/guild/raid/damage?season=112")

      await waitFor(() =>
        expect(api.load).toHaveBeenCalledWith({ path: { season: 112 } })
      )
      expect(await screen.findByTestId("gp-dmg-totals")).toBeInTheDocument()
      expect(api.load).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId("gp-load-error")).not.toBeInTheDocument()
    })
  })

  it("refreshes the raid and reads the figures again for a leader", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid/damage")
    await screen.findByTestId("gp-dmg-totals")
    const posts = () =>
      api.calls.filter((call) => call.startsWith("POST")).length
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "toolbar.refresh" })
      ).toBeEnabled()
    )
    const before = { posts: posts(), reads: api.summary.mock.calls.length }

    await userEvent.click(
      screen.getByRole("button", { name: "toolbar.refresh" })
    )

    await waitFor(() => expect(posts()).toBe(before.posts + 1))
    await waitFor(() =>
      expect(api.summary.mock.calls.length).toBeGreaterThan(before.reads)
    )
  })

  it("filters the hit list from the URL, says how many show, and clears", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(me, 2_104_000), hit(varro, 1_200_000)],
    })
    renderAt("/guild/raid/damage?encounter=Legendary:2:0&hp=p-2")

    const bar = await screen.findByTestId("gp-hit-filters")
    expect(within(bar).getByText("hitFilters.showing")).toBeInTheDocument()
    expect(
      within(bar).getByRole("button", { name: "summary.remove" })
    ).toHaveTextContent("Varro")
    expect(
      within(screen.getByTestId("gp-dmg-hits")).queryByText("Kaela")
    ).not.toBeInTheDocument()

    await userEvent.click(
      within(bar).getByRole("button", { name: "filters.clear" })
    )
    expect(screen.getByTestId("location")).not.toHaveTextContent("hp=")
    expect(screen.queryByTestId("gp-hit-filters")).not.toBeInTheDocument()
  })

  it("makes the figures above follow the filters at Whole guild, comparing picked players with the guild", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(me, 2_104_000), hit(varro, 1_200_000)],
    })
    renderAt("/guild/raid/damage?hp=p-2")

    await userEvent.click(
      await screen.findByRole("button", { name: "hitFilters.whatFollows" })
    )
    expect(await screen.findByText("hitFilters.followsAll")).toBeInTheDocument()
    const stats = screen.getByTestId("gp-dmg-stats")
    expect(within(stats).getAllByText("1")).toHaveLength(2)
    expect(within(stats).getAllByText("1.20M")).toHaveLength(2)
    // A picked player reads against the guild: 1.2M vs the 1.652M average of both hits, and 2.104M best.
    expect(
      within(stats).getByText("guildPerformance:damage.stat.pickedAvg")
    ).toBeInTheDocument()
    expect(within(stats).getByText(/−27%/)).toBeInTheDocument()
    expect(
      within(stats).getByText("guildPerformance:damage.stat.guildBestCaption")
    ).toBeInTheDocument()
  })

  it("drops the cached hits once a refresh finds the season summarised", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(me, 2_104_000), hit(varro, 1_200_000)],
    })
    renderAt("/guild/raid/damage?hp=p-2")
    // At Whole guild the stats follow the picked player's hits: Varro's one hit.
    await waitFor(() =>
      expect(
        within(screen.getByTestId("gp-dmg-stats")).getAllByText("1.20M")
      ).toHaveLength(2)
    )

    api.summary.mockResolvedValue(
      summary({
        seasons: summary().seasons.map((season) => ({
          ...season,
          detail: "Summary" as const,
        })),
      })
    )
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "toolbar.refresh" })
      ).toBeEnabled()
    )
    await userEvent.click(
      screen.getByRole("button", { name: "toolbar.refresh" })
    )

    // The summary's figures, not the cached hits filtered to Varro.
    await screen.findByTestId("gp-detail-not-kept")
    const stats = screen.getByTestId("gp-dmg-stats")
    expect(within(stats).getByText("38")).toBeInTheDocument()
    expect(within(stats).queryByText("1.20M")).not.toBeInTheDocument()
  })

  it("keeps the summary's guild figures between Own hits only and Whole guild", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/damage?from=2030-01-01T00:00:00.000Z")

    await userEvent.click(
      await screen.findByRole("button", { name: "hitFilters.whatFollows" })
    )
    expect(await screen.findByText("hitFilters.listOnly")).toBeInTheDocument()
    expect(
      within(screen.getByTestId("gp-dmg-stats")).getByText("38")
    ).toBeInTheDocument()
  })

  it("filters the hit list by a player picked in the Player column", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(me, 2_104_000), hit(varro, 1_200_000)],
    })
    renderAt("/guild/raid/damage?encounter=Legendary:2:0")

    await userEvent.click(
      await screen.findByRole("button", {
        name: "hitFilters.filterBy|hitFilters.column.player",
      })
    )
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Varro" })
    )

    expect(screen.getByTestId("location")).toHaveTextContent("hp=p-2")
    expect(screen.getByTestId("location")).toHaveTextContent("ht=Legendary")
  })
})

describe("Guild default filters", () => {
  const allEncounters = {
    bosses: null,
    encounters: "All",
    damage: "Battle",
    kills: "Exclude",
  }

  it("reads the summary with the guild's default and counts it as no change", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.settings.mockResolvedValue(settings({ defaultFilter: allEncounters }))
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-dmg-totals")).toBeInTheDocument()
    expect(api.summary.mock.calls[0]?.[0]).toMatchObject({
      query: { encounters: "All", damage: "Battle", kills: "Exclude" },
    })
    expect(
      screen.queryByRole("button", { name: /summary\.remove/ })
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("location").textContent).toBe(
      "/guild/raid/damage"
    )
  })

  it("keeps a narrowing in the URL and Reset goes back to the guild default", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.settings.mockResolvedValue(settings({ defaultFilter: allEncounters }))
    renderAt("/guild/raid/damage?enc=boss")

    await screen.findByTestId("gp-dmg-totals")
    expect(api.summary.mock.calls[0]?.[0]).toMatchObject({
      query: { encounters: "Boss" },
    })

    await userEvent.click(
      screen.getByRole("button", { name: /summary\.remove/ })
    )

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/damage"
      )
    )
    await waitFor(() =>
      expect(api.summary.mock.lastCall?.[0]).toMatchObject({
        query: { encounters: "All" },
      })
    )
  })

  it("waits for the settings before reading the summary", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.settings.mockReturnValue(new Promise(() => {}))
    renderAt("/guild/raid/damage")

    await waitFor(() =>
      expect(api.calls).toContain("GET /api/v1/guild/raid/settings")
    )
    expect(screen.queryByTestId("guild-performance")).not.toBeInTheDocument()
    expect(api.summary).not.toHaveBeenCalled()
  })

  it("falls back to the automatic filter when the settings fail to load", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    api.settings.mockRejectedValue(new ApiError(403, "forbidden"))
    renderAt("/guild/raid/damage")

    expect(await screen.findByTestId("gp-dmg-totals")).toBeInTheDocument()
    expect(api.summary.mock.calls[0]?.[0]).toMatchObject({
      query: { encounters: "All", damage: "Battle", kills: "Exclude" },
    })
  })
})

describe("First page", () => {
  it("opens Your overview by default, for a Member by their setting and for a Leader until Overview is built", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    const { unmount } = renderAt("/guild/raid")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/your-overview"
      )
    )
    unmount()

    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid")
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/your-overview"
      )
    )
  })

  it("opens the Leaders setting for an Officer, keeping the query", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", false, "Officer"))
    api.settings.mockResolvedValue(
      settings({ firstPage: { leaders: "leaderboard", members: "loops" } })
    )
    renderAt("/guild/raid?season=113")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/leaderboard?season=113"
      )
    )
  })

  it("opens the Members setting for a Member", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockResolvedValue(
      settings({ firstPage: { leaders: "leaderboard", members: "loops" } })
    )
    renderAt("/guild/raid")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/loops"
      )
    )
  })

  it("opens the first visible page when the Members' first page is hidden from them", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockResolvedValue(
      settings({
        firstPage: { leaders: "leaderboard", members: "loops" },
        hiddenPages: { officers: [], members: ["damage", "loops"] },
      })
    )
    renderAt("/guild/raid")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/your-overview"
      )
    )
  })

  it("sends a page hidden from the caller's role to the first visible one, keeping the query", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", false, "Officer"))
    api.settings.mockResolvedValue(
      settings({ hiddenPages: { officers: ["damage"], members: [] } })
    )
    renderAt("/guild/raid/damage?season=113")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/your-overview?season=113"
      )
    )
  })

  it("stays put while the settings load", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockReturnValue(new Promise(() => {}))
    renderAt("/guild/raid")

    await waitFor(() =>
      expect(api.calls).toContain("GET /api/v1/guild/raid/settings")
    )
    expect(screen.getByTestId("location").textContent).toBe("/guild/raid")
  })

  it("opens Damage when the settings fail to load", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.settings.mockRejectedValue(new ApiError(403, "forbidden"))
    renderAt("/guild/raid")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/damage"
      )
    )
  })
})

const player = (
  ref: typeof me,
  pi: number,
  damage: number,
  extra: Record<string, unknown> = {}
) =>
  ({
    player: ref,
    hits: 10,
    bombs: 0,
    damage,
    averageDamage: damage / 10,
    maxDamage: damage / 5,
    pi,
    enemies: [
      {
        unitSetId: "guildBossAvatarMagnus",
        difficulty: "Legendary",
        set: 2,
        encounterIndex: 0,
        hits: 10,
        averageDamage: damage / 10,
        maxDamage: damage / 5,
        pi,
      },
    ],
    ...extra,
  }) as NonNullable<GuildRaidSummary["players"]>[number]

const others = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    player(
      {
        // A real UUID, as `px` keeps only well-formed ids.
        playerId: `0f8a1c2e-0000-4000-8000-0000000000${index + 10}`,
        label: `Player ${index + 10}`,
        isCaller: false,
        isFormer: false,
      },
      0.9 + index * 0.01,
      10_000_000
    )
  )

describe("Performance", () => {
  const guildRows = () => [
    player(me, 1.17, 38_200_000),
    player(varro, 0.83, 41_400_000),
  ]

  it("compares players on four charts with the count, the breakdown and the toolbar's picks", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: guildRows() }))
    renderAt("/guild/raid/performance")

    for (const kind of ["pi", "average", "total", "max"]) {
      expect(
        await screen.findByTestId(`performance-chart-${kind}`)
      ).toBeInTheDocument()
    }
    expect(screen.getByTestId("performance-count").textContent).toBe(
      "performance.players:12 · performance.nonKillHits:38"
    )
    const pi = within(screen.getByTestId("performance-chart-pi"))
    expect(pi.getByText("1.17 (+17%)")).toBeInTheDocument()
    expect(pi.getByText("0.83 (−17%)")).toBeInTheDocument()
    expect(screen.getByTestId("performance-breakdown")).toBeInTheDocument()
    expect(screen.getByTestId("performance-player-select")).toBeInTheDocument()
    // PI and fair share each explain themselves.
    await userEvent.click(screen.getByTestId("performance-pi-info"))
    expect(await screen.findByText("explain.pi.example")).toBeInTheDocument()
    expect(
      screen.getByTestId("performance-fair-share-info")
    ).toHaveAccessibleName("explain.fairShare.title")
    expect(
      screen.getByTestId("performance-chart-pi-info")
    ).toHaveAccessibleName("explain.pi.title")
    await userEvent.click(screen.getByTestId("performance-average-info"))
    expect(
      await screen.findByText("explain.average.example")
    ).toBeInTheDocument()
    // Exclude players is a field of the Filters panel.
    await userEvent.click(screen.getByTestId("gp-filters"))
    expect(await screen.findByTestId("performance-exclude")).toBeInTheDocument()
  })

  it("says there are not enough players with one", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid/performance")

    expect(await screen.findByText("performance.notEnough")).toBeInTheDocument()
  })

  it("shows 8 breakdown rows, then all of them, then 8 again", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: others(10) }))
    renderAt("/guild/raid/performance")

    const breakdown = await screen.findByTestId("performance-breakdown")
    expect(within(breakdown).getAllByRole("listitem")).toHaveLength(8)
    await userEvent.click(
      within(breakdown).getByRole("button", {
        name: "performance.breakdown.showAllPlayers:10",
      })
    )
    expect(within(breakdown).getAllByRole("listitem")).toHaveLength(10)
    await userEvent.click(
      within(breakdown).getByRole("button", {
        name: "performance.breakdown.showFewer",
      })
    )
    expect(within(breakdown).getAllByRole("listitem")).toHaveLength(8)
  })

  it("reads the summary again without the excluded players, and counts them", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(
      summary({ players: [...guildRows(), ...others(1)] })
    )
    renderAt("/guild/raid/performance?px=0f8a1c2e-0000-4000-8000-000000000010")

    await waitFor(() =>
      expect(screen.getByTestId("performance-count").textContent).toContain(
        "performance.excludedCount:1"
      )
    )
    expect(
      api.summary.mock.calls.some(
        ([params]) =>
          JSON.stringify(
            (params as { query?: { excludedPlayers?: unknown } }).query
              ?.excludedPlayers
          ) === JSON.stringify(["0f8a1c2e-0000-4000-8000-000000000010"])
      )
    ).toBe(true)
  })

  it("opens one player's view from the URL and goes back to the whole guild", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: guildRows() }))
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(varro, 1_500_000), hit(me, 2_000_000)],
    })
    renderAt("/guild/raid/performance?pp=p-2")

    const view = await screen.findByTestId("performance-player")
    expect(
      within(view).getByText(/performance\.player\.rank/)
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        within(screen.getByTestId("performance-strip")).getByRole("img")
      ).toHaveAccessibleName("performance.strip.label:1")
    )
    await userEvent.click(
      within(view).getByRole("button", { name: "performance.player.back" })
    )
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/performance"
      )
    )
  })

  it("opens a player from their bar or their name in the breakdown", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: guildRows() }))
    renderAt("/guild/raid/performance")

    const pi = await screen.findByTestId("performance-chart-pi")
    await userEvent.click(
      within(pi).getAllByRole("button", { name: "performance.openPlayer" })[1]!
    )
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/performance?pp=p-2"
      )
    )
    await userEvent.click(
      (
        await screen.findAllByRole("button", {
          name: "performance.player.back",
        })
      )[0]!
    )
    await userEvent.click(
      within(await screen.findByTestId("performance-breakdown")).getByRole(
        "button",
        { name: /^Kaela/ }
      )
    )
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/performance?pp=p-me"
      )
    )
  })

  it("excludes the open player in place, without going back in the history", async () => {
    const id = "0f8a1c2e-0000-4000-8000-000000000010"
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(
      summary({ players: [...guildRows(), ...others(2)] })
    )
    renderAt("/guild/raid/performance")

    await userEvent.click(
      within(await screen.findByTestId("performance-breakdown")).getByRole(
        "button",
        { name: /^Player 10/ }
      )
    )
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        `/guild/raid/performance?pp=${id}`
      )
    )
    await userEvent.click(screen.getByTestId("gp-filters"))
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Player 10" })
    )

    // The exclusion stays: going back would have restored the URL before it.
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        `/guild/raid/performance?px=${id}`
      )
    )
  })

  it("keeps the breakdown's Show all when a player is opened and closed", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: others(10) }))
    renderAt("/guild/raid/performance")

    const breakdown = await screen.findByTestId("performance-breakdown")
    await userEvent.click(
      within(breakdown).getByRole("button", {
        name: "performance.breakdown.showAllPlayers:10",
      })
    )
    await userEvent.click(
      within(breakdown).getByRole("button", { name: /^Player 19/ })
    )
    await userEvent.click(
      (
        await screen.findAllByRole("button", {
          name: "performance.player.back",
        })
      )[0]!
    )
    expect(
      within(await screen.findByTestId("performance-breakdown")).getAllByRole(
        "listitem"
      )
    ).toHaveLength(10)
  })

  it("drops a player the summary does not list", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: guildRows() }))
    renderAt("/guild/raid/performance?pp=nobody")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/performance"
      )
    )
  })

  it("shows a member their PI on the scale, drops a shared link's player and exclusions and never sends them", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.summary.mockResolvedValue(
      summary({ players: [player(me, 1.09, 21_840_000)] })
    )
    renderAt("/guild/raid/performance?pp=p-2&px=p-2")

    expect(await screen.findByTestId("performance-member")).toBeInTheDocument()
    expect(screen.getByText("1.09")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/performance"
      )
    )
    expect(
      screen.queryByTestId("performance-player-select")
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId("performance-exclude")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("performance-breakdown")
    ).not.toBeInTheDocument()
    for (const [params] of api.summary.mock.calls) {
      expect(
        (params as { query?: { excludedPlayers?: unknown } }).query
          ?.excludedPlayers
      ).toBeUndefined()
    }
  })

  it("shows the guild averages per encounter while unconfirmed", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    renderAt("/guild/raid/performance")

    expect(
      await screen.findByText("performance.unconfirmed.title")
    ).toBeInTheDocument()
    expect(screen.getByTestId("gp-unconfirmed")).toBeInTheDocument()
  })

  it("switches between the charts over one ranked list on mobile", async () => {
    setViewportWidth(390)
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(summary({ players: guildRows() }))
    renderAt("/guild/raid/performance")

    const charts = await screen.findByTestId("performance-charts")
    expect(within(charts).getByText("1.17 (+17%)")).toBeInTheDocument()
    await userEvent.click(
      within(charts).getByRole("radio", {
        name: "performance.charts.total.short",
      })
    )
    expect(within(charts).getByText(/\(\+4%\)/)).toBeInTheDocument()
    expect(within(charts).getByText(/\(−4%\)/)).toBeInTheDocument()
  })
})

describe("Your overview", () => {
  it("reads the day of a live season in the season line", async () => {
    const day = 24 * 60 * 60 * 1000
    const startsAt = new Date(Date.now() - 8.5 * day).toISOString()
    const endsAt = new Date(Date.parse(startsAt) + 13 * day).toISOString()
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.summary.mockResolvedValue(
      summary({
        players: [player(me, 1.09, 21_840_000)],
        seasons: [
          { season: 114, final: false, detail: "Full", startsAt, endsAt },
          {
            season: 113,
            final: true,
            detail: "Full",
            startsAt: null,
            endsAt: null,
          },
        ],
      })
    )
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [],
    })
    renderAt("/guild/raid/your-overview")

    expect(
      within(await screen.findByTestId("your-season")).getByText(
        "guildPerformance:yourOverview.seasonLive"
      )
    ).toBeInTheDocument()
  })

  it("sums up the caller's season, compares each encounter and links their hits on Damage", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.summary.mockResolvedValue(
      summary({ players: [player(me, 1.09, 21_840_000, { bombs: 3 })] })
    )
    api.hits.mockResolvedValue({
      season: 114,
      filter: summary().filter,
      hits: [hit(me, 2_100_000), hit(me, 1_800_000), hit(me, 1_200_000)],
    })
    renderAt("/guild/raid/your-overview")

    const season = await screen.findByTestId("your-season")
    expect(within(season).getByText("1.09")).toBeInTheDocument()
    expect(within(season).getByTestId("your-pi-info")).toBeInTheDocument()
    expect(
      within(season).getByTestId("your-fair-share-info")
    ).toBeInTheDocument()
    expect(
      within(season).getByText(
        "guildPerformance:yourOverview.bombs:3 · guildPerformance:yourOverview.guildHits:38"
      )
    ).toBeInTheDocument()
    expect(screen.getAllByTestId("your-vs-guild-row")).toHaveLength(1)
    await waitFor(() =>
      expect(screen.getAllByTestId("your-best-hit")).toHaveLength(3)
    )
    const link = screen.getByTestId("your-damage-link")
    expect(link).toHaveTextContent("guildPerformance:yourOverview.allHits:3")
    expect(link.getAttribute("href")).toBe("/guild/raid/damage?hp=p-me")
    expect(
      screen.getByText("guildPerformance:yourOverview.othersHidden")
    ).toBeInTheDocument()
  })

  it("waits for the hits before listing best hits or copying", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(
      summary({ players: [player(me, 1.09, 21_840_000)] })
    )
    api.hits.mockReturnValue(new Promise(() => {}))
    renderAt("/guild/raid/your-overview")

    expect(await screen.findByTestId("gp-hits-loading")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "guildPerformance:yourOverview.copy" })
    ).toBeDisabled()
    expect(screen.queryByTestId("your-damage-link")).not.toBeInTheDocument()
  })

  it("copies the caller's season for Discord and says so, or says it could not", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    api.summary.mockResolvedValue(
      summary({ players: [player(me, 1.09, 21_840_000, { bombs: 3 })] })
    )
    renderAt("/guild/raid/your-overview")

    const copy = await screen.findByRole("button", {
      name: "guildPerformance:yourOverview.copy",
    })
    await waitFor(() => expect(api.hits).toHaveBeenCalled())
    await userEvent.click(copy)
    await waitFor(() =>
      expect(toasts.success).toHaveBeenCalledWith(
        "guildPerformance:yourOverview.copied"
      )
    )
    expect(String(writeText.mock.calls[0]?.[0]).split("\n")).toEqual([
      "guildPerformance:yourOverview.copyFirst",
      "guildPerformance:yourOverview.copyLine:1|2.10M",
    ])

    writeText.mockRejectedValue(new Error("denied"))
    await userEvent.click(copy)
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        "guildPerformance:damage.copyFailed"
      )
    )
  })

  it("says none of the caller's hits match, keeping the guild averages", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.summary.mockResolvedValue(summary({ players: [] }))
    renderAt("/guild/raid/your-overview")

    expect(await screen.findByText("yourOverview.noHits")).toBeInTheDocument()
    expect(screen.getAllByTestId("your-vs-guild-row")).toHaveLength(1)
    expect(screen.queryByTestId("your-best-hits")).not.toBeInTheDocument()
  })

  it("waits for confirmation without the caller's figures", async () => {
    api.guild.mockResolvedValue(guild("GuildAggregates"))
    renderAt("/guild/raid/your-overview")

    expect(
      await screen.findByText("yourOverview.unconfirmed")
    ).toBeInTheDocument()
    expect(screen.getByTestId("gp-unconfirmed")).toBeInTheDocument()
    expect(screen.queryByTestId("your-season")).not.toBeInTheDocument()
    expect(screen.getByTestId("your-vs-guild")).toBeInTheDocument()
  })

  it("stacks into cards on mobile", async () => {
    setViewportWidth(390)
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.summary.mockResolvedValue(
      summary({ players: [player(me, 1.09, 21_840_000)] })
    )
    renderAt("/guild/raid/your-overview")

    expect(await screen.findByTestId("your-season")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getAllByTestId("your-best-hit")).toHaveLength(1)
    )
  })
})

/** Opens the switcher and chooses season 112, listed fourth and not loaded. */
async function choose112() {
  await screen.findByTestId("gp-dmg-totals")
  await userEvent.click(
    screen.getByRole("combobox", { name: "toolbar.season" })
  )
  const option = (await screen.findAllByRole("option")).at(3)
  if (!option) throw new Error("Season 112 is not listed")
  await userEvent.click(option)
}

const hitsRead = () => api.calls.some((call) => call.endsWith("/hits"))

/** Season 113 kept as a summary: best hits without teams, no loops. */
const summarised = () =>
  summary({
    season: 113,
    seasons: [
      {
        season: 114,
        final: false,
        detail: "Full",
        startsAt: null,
        endsAt: null,
      },
      {
        season: 113,
        final: true,
        detail: "Summary",
        startsAt: null,
        endsAt: null,
      },
    ],
    overall: {
      hits: 38,
      players: 12,
      averageDamage: 1_420_000,
      maxDamage: 3_100_000,
      topHits: [{ damage: 2_880_000, units: keptTeam, player: varro }],
    },
    enemies: [
      {
        ...magnus,
        topHits: [
          { damage: 900_000, units: keptTeam, player: varro },
          { damage: 700_000, units: keptTeam, player: me },
        ],
      },
    ],
    loops: summary().loops,
    comps: [],
    players: [player(me, 1.17, 38_200_000), player(varro, 0.83, 41_400_000)],
  })

const keptTeam = [
  { unitId: "ultraTitus", kind: "hero" as const, position: 0, power: 1 },
]

/** The kept team's portraits on the page. */
const keptPortraits = () =>
  screen
    .queryAllByRole("group", { name: "guildPerformance:team.label" })
    .filter((team) => within(team).queryAllByRole("button").length > 0)

describe("A summarised season", () => {
  beforeEach(() => {
    api.summary.mockResolvedValue(summarised())
  })

  it.each([
    ["desktop", 1280],
    ["mobile", 390],
  ])(
    "keeps Damage's best hit with its team and notes the hits aren't kept (%s)",
    async (_, width) => {
      setViewportWidth(width)
      api.guild.mockResolvedValue(guild("WholeGuild"))
      renderAt("/guild/raid/damage?season=113")

      const note = await screen.findByTestId("gp-detail-not-kept")
      expect(note).toHaveTextContent("state.detailNotKept.title")
      expect(screen.getByTestId("gp-dmg-stats")).toBeInTheDocument()
      expect(keptPortraits().length).toBeGreaterThan(0)
      expect(screen.getByText("2,880,000")).toBeInTheDocument()
      expect(screen.queryByTestId("gp-dmg-spread")).not.toBeInTheDocument()
      expect(hitsRead()).toBe(false)
    }
  )

  it("shows every encounter in view on Damage though a Target was picked on a full season", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    // A pick has no filter to clear it on a summarised season: it waits in the URL instead of narrowing the view.
    renderAt("/guild/raid/damage?season=113&ht=Legendary:2:0")

    await screen.findByTestId("gp-detail-not-kept")
    expect(
      screen.getByText("guildPerformance:damage.encountersCaption:1")
    ).toBeInTheDocument()
    expect(
      screen.queryByText("guildPerformance:damage.detailCaption")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("location")).toHaveTextContent("ht=Legendary")
  })

  it("replaces one player's hit strip with the note, keeping their charts", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid/performance?season=113&pp=p-2")

    const view = await screen.findByTestId("performance-player")
    expect(within(view).getByTestId("gp-detail-not-kept")).toBeInTheDocument()
    expect(screen.queryByTestId("performance-strip")).not.toBeInTheDocument()
    expect(hitsRead()).toBe(false)
  })

  it("replaces Your best hits with the note and copies from the figures", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/your-overview?season=113")

    const best = await screen.findByTestId("your-best-hits")
    expect(within(best).getByTestId("gp-detail-not-kept")).toBeInTheDocument()
    expect(screen.queryByTestId("your-damage-link")).not.toBeInTheDocument()
    const copy = within(best).getByRole("button", {
      name: "guildPerformance:yourOverview.copy",
    })
    expect(copy).toBeEnabled()
    await userEvent.click(copy)
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(String(writeText.mock.calls[0]?.[0])).toContain(
      "guildPerformance:yourOverview.copyLine"
    )
    expect(hitsRead()).toBe(false)
  })

  it("shows each Leaderboard row's team and says each player's best hit is kept", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/leaderboard?season=113")

    await waitFor(() => expect(keptPortraits()).toHaveLength(2))
    expect(screen.getByTestId("gp-lb-summary-note")).toHaveTextContent(
      "leaderboard.summaryNote"
    )
    expect(screen.queryByTestId("gp-detail-not-kept")).not.toBeInTheDocument()
  })

  it("has no summary note on a full season's Leaderboard", async () => {
    api.summary.mockResolvedValue(summary())
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/leaderboard")

    expect(await screen.findByTestId("gp-lb-topn")).toBeInTheDocument()
    expect(screen.queryByTestId("gp-lb-summary-note")).not.toBeInTheDocument()
  })

  it("shows its kept loops on Loops, without the note", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild"))
    renderAt("/guild/raid/loops?season=113")

    expect(await screen.findByTestId("gp-loops-card")).toBeInTheDocument()
    expect(screen.queryByTestId("gp-detail-not-kept")).not.toBeInTheDocument()
  })
})
