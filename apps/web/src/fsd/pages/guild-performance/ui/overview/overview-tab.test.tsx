import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildRaidStatusResponse } from "@/entities/guild-raid-status"
import type { GuildRaidAccess } from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import {
  guildResponse,
  raidSettingsResponse,
  READY_AS_OF,
  playerRef,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { act, render, screen, waitFor, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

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

import { RaidPageHarness } from "../raid-page-harness"
import { OverviewTab } from "./overview-tab"

type Season = NonNullable<GuildRaidStatusResponse["season"]>
type Prime = Season["primes"][number]

const prime = (
  encounterIndex: number,
  remainingHp: number,
  overrides: Partial<Prime> = {}
): Prime => ({
  encounterIndex,
  unitSetId: `Prime${encounterIndex}`,
  progressionIndex: 5,
  remainingHp,
  maximumHp: 800_000,
  modifiers: [
    {
      modifierId: "mod",
      type: "bossStatPctDecrease",
      target: "dmg",
      subtarget: null,
      amount: 15,
      activationRemainingHp: 400_000,
      active: remainingHp === 0,
    },
  ],
  ...overrides,
})

const season = (overrides: Partial<Season> = {}): Season => ({
  seasonNumber: 114,
  seasonConfigId: "guild_boss_season_config_1",
  endsAt: null,
  tierIndex: 4,
  setIndex: 3,
  setCount: 5,
  difficulty: "Legendary",
  boss: {
    unitSetId: "BossA",
    progressionIndex: 5,
    remainingHp: 21_400_000,
    maximumHp: 37_500_000,
    isUpcoming: false,
  },
  primes: [prime(1, 0), prime(2, 800_000)],
  lastDefeated: null,
  ...overrides,
})

const status = (
  value: Season | null,
  state: GuildRaidStatusResponse["state"] = value ? "active" : "noActiveSeason"
) => ({
  state,
  observedAt: READY_AS_OF,
  freshness: "fresh",
  lastGuildSyncSucceededAt: READY_AS_OF,
  season: value,
})

const summary = (hits: number | null = 386) => ({
  season: 114,
  seasons: [
    { season: 114, final: false, startsAt: null, endsAt: null },
    { season: 113, final: true, startsAt: null, endsAt: null },
  ],
  totals: hits === null ? null : { battleHits: hits },
})

const renderTab = (access: GuildRaidAccess = "WholeGuild") =>
  render(
    <RaidPageHarness access={access}>
      <OverviewTab />
    </RaidPageHarness>
  )

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(READY_AS_OF))
  api.guild
    .mockReset()
    .mockResolvedValue(guildResponse("WholeGuild", "Officer"))
  api.settings.mockReset().mockResolvedValue(raidSettingsResponse())
  api.status.mockReset().mockResolvedValue(status(season()))
  api.summary.mockReset().mockResolvedValue(summary())
  api.readiness.mockReset().mockResolvedValue(
    readinessResponse(
      Array.from({ length: 12 }, (_, index) =>
        readinessRowOf(`P${String(index).padStart(2, "0")}`, 2, {
          compIds: index < 3 ? ["Neuro"] : [],
        })
      )
    )
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("Current boss", () => {
  it("shows a living boss between its primes, with the season's hits", async () => {
    renderTab()

    const card = within(await screen.findByTestId("overview-boss"))
    expect(card.getByText("Legendary 4")).toBeInTheDocument()
    expect(await card.findByText("[GRIM] Iron Wake")).toBeInTheDocument()
    expect(
      await card.findByText("Season 114 · 386 hits logged")
    ).toBeInTheDocument()
    const boss = within(card.getByTestId("overview-boss-panel"))
    expect(boss.getByText("Current boss")).toBeInTheDocument()
    expect(boss.getByText("21.40M/37.50M HP")).toBeInTheDocument()
    const left = within(card.getByTestId("overview-prime-left"))
    expect(left.getByText("Killed")).toBeInTheDocument()
    const right = within(card.getByTestId("overview-prime-right"))
    expect(right.getByText("Not started")).toBeInTheDocument()
    expect(right.getByText("800.00K/800.00K HP")).toBeInTheDocument()
  })

  it("titles an untouched boss Next boss and says when the last one died", async () => {
    const next = (defeatedAt: string) =>
      status(
        season({
          boss: {
            unitSetId: "BossB",
            progressionIndex: 5,
            remainingHp: 0,
            maximumHp: 37_500_000,
            isUpcoming: true,
          },
          lastDefeated: {
            unitSetId: "BossA",
            difficulty: "Legendary",
            setIndex: 2,
            defeatedAt,
          },
        })
      )
    const today = new Date(READY_AS_OF)
    today.setMinutes(today.getMinutes() - 30)
    api.status.mockResolvedValue(next(today.toISOString()))
    const { unmount } = renderTab()
    const panel = within(await screen.findByTestId("overview-boss-panel"))
    expect(panel.getByText("Next boss")).toBeInTheDocument()
    expect(panel.getByText("37.50M/37.50M HP")).toBeInTheDocument()
    expect(panel.getByText(/killed at \d\d:\d\d/)).toBeInTheDocument()
    unmount()

    api.status.mockResolvedValue(next("2026-12-20T12:00:00.000Z"))
    renderTab()
    expect(
      within(await screen.findByTestId("overview-boss-panel")).getByText(
        /killed at Dec 20/
      )
    ).toBeInTheDocument()
  })

  it("says a prime's HP is unknown without a bar, and leaves out missing modifiers", async () => {
    api.status.mockResolvedValue(
      status(
        season({
          primes: [
            prime(1, 0, {
              remainingHp: null,
              maximumHp: null,
              modifiers: [],
            } as never),
          ],
        })
      )
    )
    renderTab()

    const left = within(await screen.findByTestId("overview-prime-left"))
    expect(left.getByText("HP unknown")).toBeInTheDocument()
    expect(left.queryByRole("progressbar")).toBeNull()
    expect(left.queryByRole("list")).toBeNull()
    expect(screen.queryByTestId("overview-prime-right")).toBeNull()
  })

  it("leaves out the hit count at Own hits only", async () => {
    api.summary.mockResolvedValue(summary(null))
    renderTab("Own")
    expect(await screen.findByText("Season 114")).toBeInTheDocument()
    expect(screen.queryByText(/hits logged/)).toBeNull()
  })

  it("drops a cached hit count and a picked comp when the level is lowered", async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Abe", 1, { compIds: ["Neuro"] }),
        readinessRowOf("Me", 1, { player: playerRef("Me", true) }),
      ])
    )
    const { rerender } = renderTab()
    expect(await screen.findByText(/386 hits logged/)).toBeInTheDocument()
    const comps = within(await screen.findByTestId("overview-comps"))
    await user.click(comps.getAllByRole("radio")[0]!)
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(1)

    rerender(
      <RaidPageHarness access="Own">
        <OverviewTab />
      </RaidPageHarness>
    )
    expect(screen.getByText("Season 114")).toBeInTheDocument()
    expect(screen.queryByText(/hits logged/)).toBeNull()
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(1)
    expect(screen.getByTestId("readiness-row")).toHaveTextContent("Me")
  })

  it("links the newest final season between seasons, keeping readiness", async () => {
    api.status.mockResolvedValue(status(null))
    renderTab()

    expect(await screen.findByText("No boss data yet")).toBeInTheDocument()
    expect(
      await screen.findByRole("link", {
        name: "See Season 113's final summary",
      })
    ).toHaveAttribute("href", "/guild/raid/leaderboard?season=113")
    expect(await screen.findByTestId("readiness-tiles")).toBeInTheDocument()
    expect(screen.getByTestId("readiness-table")).toBeInTheDocument()
  })

  it("links Your overview when the Leaderboard is hidden from the role", async () => {
    api.guild.mockResolvedValue(guildResponse("OwnAndAggregates"))
    api.settings.mockResolvedValue(raidSettingsResponse(["leaderboard"]))
    api.status.mockResolvedValue(status(null))
    renderTab("OwnAndAggregates")

    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: "See Season 113's final summary" })
      ).toHaveAttribute("href", "/guild/raid/your-overview?season=113")
    )
  })

  it("has no link when the guild's raid was never read", async () => {
    api.status.mockRejectedValue(
      new ApiError(
        409,
        "The linked guild has no Guild Raid status observation yet."
      )
    )
    renderTab()
    expect(await screen.findByText("No boss data yet")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /final summary/ })).toBeNull()
  })

  it("shows an error with Retry for a failed status, and the roster still works", async () => {
    const user = userEvent.setup()
    api.status.mockRejectedValueOnce(new ApiError(500, "down"))
    renderTab()

    const error = within(await screen.findByTestId("overview-boss-error"))
    expect(await screen.findByTestId("readiness-table")).toBeInTheDocument()
    await user.click(error.getByRole("button"))
    expect(await screen.findByTestId("overview-boss")).toBeInTheDocument()
  })
})

describe("Overview readiness", () => {
  it("shows 10 rows, then the rest", async () => {
    const user = userEvent.setup()
    renderTab()
    await screen.findByTestId("readiness-table")
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(10)
    await user.click(
      screen.getByRole("button", { name: "Show 2 more players" })
    )
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(12)
  })

  it("narrows the roster to a picked comp, not the tiles, until it is pressed again", async () => {
    const user = userEvent.setup()
    renderTab()
    const comps = within(await screen.findByTestId("overview-comps"))
    const neuro = comps.getByRole("radio", { name: "Neuro" })
    await user.click(neuro)
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(3)
    expect(screen.getByText("41–43 / 72")).toBeInTheDocument()
    await user.click(neuro)
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(10)
  })

  it("offers Clear when new data leaves nobody with the picked comp", async () => {
    const user = userEvent.setup()
    const { queryClient } = renderTab()
    const comps = within(await screen.findByTestId("overview-comps"))
    await user.click(comps.getByRole("radio", { name: "Neuro" }))
    api.readiness.mockResolvedValue(
      readinessResponse([readinessRowOf("Bo", 1, { compIds: ["AdMech"] })])
    )
    await act(() => queryClient.invalidateQueries())

    const empty = within(await screen.findByTestId("overview-no-match"))
    expect(empty.getByText("No player has used this comp")).toBeInTheDocument()
    await user.click(empty.getByRole("button", { name: "Clear" }))
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(1)
  })

  it("has no comp row without recorded comps, or below Whole guild", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([readinessRowOf("Bo", 1)])
    )
    const { unmount } = renderTab()
    await screen.findByTestId("readiness-table")
    expect(screen.queryByTestId("overview-comps")).toBeNull()
    unmount()

    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Me", 1, {
          player: playerRef("Me", true),
          compIds: ["Neuro"],
        }),
      ])
    )
    renderTab("OwnAndAggregates")
    await screen.findByTestId("readiness-table")
    expect(screen.queryByTestId("overview-comps")).toBeNull()
  })

  it("puts a prime's modifiers on its HP bar, with their text in a hint", async () => {
    const user = userEvent.setup()
    renderTab()
    const bars = await screen.findAllByTestId("raid-modifier-bar")
    const [icon] = within(bars[0]!).getAllByRole("button")
    // Activates at 400,000 of 800,000 HP: its segment is the upper half of the bar.
    expect(icon!.closest("li")).toHaveStyle({ left: "50%", width: "50%" })
    expect(
      within(bars[0]!).getAllByTestId("raid-modifier-active")
    ).toHaveLength(1)
    expect(within(bars[1]!).queryByTestId("raid-modifier-active")).toBeNull()
    // Only the prime with a modifier still ahead spells one out.
    expect(screen.getAllByTestId("raid-next-modifier")).toHaveLength(1)
    await user.hover(icon!)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Damage -15%")
  })

  it("gives each living target the chance that bombs kill it", async () => {
    // 9 bombs are ready, 4 of them with players usually active now, each doing 14,000 to 18,000.
    api.status.mockResolvedValue(
      status(season({ primes: [prime(1, 20_000), prime(2, 140_000)] }))
    )
    renderTab()

    const card = within(await screen.findByTestId("overview-boss"))
    const left = within(card.getByTestId("overview-prime-left"))
    expect(await left.findByText("Bomb kill chance: 100%")).toBeInTheDocument()
    expect(left.getByText("Usually active now: 100%")).toBeInTheDocument()
    expect(
      left.getByRole("button", { name: /Takes 2 bombs/ })
    ).toBeInTheDocument()
    const right = within(card.getByTestId("overview-prime-right"))
    expect(right.getByText("Bomb kill chance: 87%")).toBeInTheDocument()
    expect(right.getByText("Usually active now: 0%")).toBeInTheDocument()
    expect(
      right.getByRole("button", { name: /Takes 8 to 10 bombs/ })
    ).toBeInTheDocument()
    const boss = within(card.getByTestId("overview-boss-panel"))
    expect(boss.getByText("Bomb kill chance: 0%")).toBeInTheDocument()
    expect(boss.queryByText(/Usually active now/)).toBeNull()
  })

  it("leaves out the kill chance and the damage while nobody can tell what a bomb does", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([], { bombDamage: null, bombsAssumed: 0 })
    )
    renderTab()

    const bombs = within(await screen.findByTestId("readiness-bombs"))
    expect(bombs.getByText("4 usually active now")).toBeInTheDocument()
    expect(bombs.queryByText(/damage|assumed/)).toBeNull()
    expect(await screen.findByTestId("overview-boss-panel")).toBeInTheDocument()
    expect(screen.queryByTestId("overview-kill-chance")).toBeNull()
  })

  it("puts the boss first on a phone", async () => {
    setViewportWidth(390)
    renderTab()
    const card = within(await screen.findByTestId("overview-boss"))
    expect(
      card
        .getAllByTestId(/overview-(boss-panel|prime-)/)
        .map((panel) => panel.dataset.testid)
    ).toEqual([
      "overview-boss-panel",
      "overview-prime-left",
      "overview-prime-right",
    ])
    expect(await screen.findByTestId("readiness-list")).toBeInTheDocument()
  })
})
