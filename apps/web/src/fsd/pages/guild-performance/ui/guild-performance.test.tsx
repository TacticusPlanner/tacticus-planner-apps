import userEvent from "@testing-library/user-event"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidAccess,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import { render, screen, waitFor, within } from "@/test/render"

const api = vi.hoisted(() => ({
  guild: vi.fn(),
  summary: vi.fn(),
  hits: vi.fn(),
  calls: [] as string[],
}))

vi.mock("@/shared/tour", () => ({ useTourPageSteps: vi.fn() }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && "count" in options ? `${key}:${String(options.count)}` : key,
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
      if (call.path.startsWith("/api/v1/guild/raid-status")) {
        return {
          state: "noActiveSeason",
          observedAt: "2026-11-28T10:00:00Z",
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

const me = { playerId: "p-me", label: "Kaela", isCaller: true, isFormer: false }
const varro = {
  playerId: "p-2",
  label: "Varro",
  isCaller: false,
  isFormer: false,
}

function guild(access: GuildRaidAccess, leader = false) {
  return {
    state: "registered",
    guild: {
      guildId: "g-1",
      tacticusGuildId: "t-1",
      tag: "GRIM",
      name: "Iron Wake",
      level: 40,
      lastSyncSucceededAt: null,
      callerRole: leader ? "Leader" : "Member",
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

const magnus = {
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
} as const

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
          <Route element={null} index />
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

beforeEach(() => {
  api.calls.length = 0
  api.guild.mockReset()
  api.summary.mockReset().mockResolvedValue(summary())
  api.hits.mockReset().mockResolvedValue({
    season: 114,
    filter: summary().filter,
    hits: [hit(me, 2_104_000)],
  })
})

describe("Guild Performance shell", () => {
  it("shows a Whole guild leader the page question, the toolbar with Refresh and every name", async () => {
    api.guild.mockResolvedValue(guild("WholeGuild", true))
    renderAt("/guild/raid/damage")

    expect(
      await screen.findByText("access.title.wholeGuild")
    ).toBeInTheDocument()
    expect(screen.getByText("tabs.damage.question")).toBeInTheDocument()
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
  it("shows a member their own hits, the hidden count and a locked player chip", async () => {
    api.guild.mockResolvedValue(guild("OwnAndAggregates"))
    renderAt("/guild/raid/damage?encounter=guildBossAvatarMagnus:Legendary")

    expect(
      await screen.findByText("guildPerformance:damage.hiddenHits:37")
    ).toBeInTheDocument()
    expect(screen.getByText("toolbar.playerYou")).toBeInTheDocument()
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
