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
  modifiers: vi.fn(),
  calls: [] as string[],
  observedAt: "2026-11-28T10:00:00Z",
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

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
      if (call.path === "/api/v1/guild/raid/settings") return api.settings()
      if (call.path.endsWith("/modifiers")) return api.modifiers(call.params)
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
      { season: 114, final: false },
      { season: 113, final: true },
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
  api.guild.mockReset()
  api.summary.mockReset().mockResolvedValue(summary())
  api.settings.mockReset().mockResolvedValue(settings())
  api.modifiers.mockReset().mockResolvedValue({ season: 114, encounters: [] })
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
  it("opens Damage for a Member while the Members' first page is not built yet", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid")

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(
        "/guild/raid/damage"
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
        "/guild/raid/leaderboard"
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
        "/guild/raid/leaderboard?season=113"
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

describe("Loops dialog modifiers", () => {
  const encounter = (encounterIndex: number, text: string | null) => ({
    difficulty: "Legendary",
    set: 2,
    encounterIndex,
    encounterType: encounterIndex === 0 ? "Boss" : "SideBoss",
    unitSetId: "guildBossAvatarMagnus",
    text,
  })

  async function openDialog() {
    const card = await screen.findByTestId("gp-loops-card")
    await userEvent.click(within(card).getAllByRole("button")[0]!)
    return screen.findByRole("dialog")
  }

  it("shows the boss's modifier and no line for an empty prime", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.modifiers.mockResolvedValue({
      season: 114,
      encounters: [
        encounter(0, "+50% crit damage"),
        encounter(1, ""),
        encounter(2, null),
      ],
    })
    renderAt("/guild/raid/loops")

    const dialog = await openDialog()
    const lines = await within(dialog).findByTestId("gp-loops-modifiers")
    expect(lines).toHaveTextContent("loops.legend.boss")
    expect(lines).toHaveTextContent("+50% crit damage")
    expect(lines).not.toHaveTextContent("loops.legend.left")
    expect(lines).not.toHaveTextContent("loops.legend.right")
    expect(api.modifiers.mock.calls[0]?.[0]).toMatchObject({
      path: { season: "114" },
    })
  })

  it("shows no modifiers, and no error, when the read is refused", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    api.modifiers.mockRejectedValue(
      new ApiError(403, "forbidden", { issueCode: "guildRaidAccessDenied" })
    )
    renderAt("/guild/raid/loops")

    const dialog = await openDialog()
    await waitFor(() => expect(api.modifiers).toHaveBeenCalled())
    expect(
      within(dialog).queryByTestId("gp-loops-modifiers")
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId("gp-load-error")).not.toBeInTheDocument()
  })
})
