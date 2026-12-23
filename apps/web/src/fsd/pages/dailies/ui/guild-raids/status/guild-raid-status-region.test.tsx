import { render, screen } from "@/test/render"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"

import type { GuildRaidsViewModel } from "../../../model/guild-raids/guild-raid-status-view-model"
import { GuildRaidStatusRegion } from "./guild-raid-status-region"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

const NOW = Date.now()

function activeViewModel(
  overrides: Partial<
    Extract<GuildRaidsViewModel["status"], { kind: "active" }>
  > = {}
): GuildRaidsViewModel {
  return {
    status: {
      kind: "active",
      freshness: "fresh",
      observedAtMs: NOW - 5 * 60_000,
      lastGuildSyncSucceededAtMs: NOW - 10 * 60_000,
      catalogWarning: false,
      season: {
        seasonNumber: 12,
        tierNumber: 3,
        setNumber: 2,
        setCount: 3,
        difficulty: "Epic",
        endsAt: { kind: "unavailable" },
        lastDefeated: null,
        boss: {
          unitSetId: "GuildBoss4Boss1OrksGhazghkull",
          name: "Ghazghkull",
          portraitSrc: undefined,
          remainingHp: 1000,
          maximumHp: 5000,
          isUpcoming: false,
          progressionIndex: 1,
        },
        primes: [
          {
            encounterIndex: 1,
            unitSetId: "GuildBoss4MiniBoss1OrksBigMek",
            name: "Gibbascrapz",
            portraitSrc: undefined,
            hp: { kind: "known", remaining: 200, max: 800 },
            modifiers: [
              {
                modifierId: "mod-1",
                effect: {
                  type: "bossStatPctDecrease",
                  target: "dmg",
                  amount: 15,
                  bossUnitSetId: "GuildBoss4Boss1OrksGhazghkull",
                },
                activation: { kind: "known", remainingHp: 500, active: false },
              },
              {
                modifierId: "mod-2",
                effect: {
                  type: "bossStatPctDecrease",
                  target: "movement",
                  amount: 1,
                  bossUnitSetId: "GuildBoss4Boss1OrksGhazghkull",
                },
                activation: { kind: "unknown" },
              },
            ],
          },
          {
            encounterIndex: 2,
            unitSetId: "GuildBoss4MiniBoss2OrksNob",
            name: "Tanksmasha",
            portraitSrc: undefined,
            hp: { kind: "known", remaining: 300, max: 900 },
            modifiers: [
              {
                modifierId: "mod-3",
                effect: {
                  type: "bossStatPctDecrease",
                  target: "fixedArmor",
                  amount: 10,
                  bossUnitSetId: "GuildBoss4Boss1OrksGhazghkull",
                },
                activation: { kind: "known", remainingHp: 700, active: true },
              },
            ],
          },
        ],
      },
      ...overrides,
    },
    liveSeason: null,
    resources: { kind: "unavailable" },
    refresh: vi.fn(),
    isRefreshing: false,
    hasRefreshError: false,
    keyIssue: null,
  }
}

describe("GuildRaidStatusRegion", () => {
  it("renders the loading state", () => {
    const viewModel: GuildRaidsViewModel = {
      status: { kind: "loading" },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: false,
      hasRefreshError: false,
      keyIssue: null,
    }
    render(<GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />)
    expect(screen.getByTestId("guild-raid-status-loading")).toBeInTheDocument()
  })

  it("renders the error state with a retry action", () => {
    const retry = vi.fn()
    const viewModel: GuildRaidsViewModel = {
      status: { kind: "error", retry },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: false,
      hasRefreshError: false,
      keyIssue: null,
    }
    render(<GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />)
    expect(screen.getByTestId("guild-raid-status-error")).toBeInTheDocument()
  })

  it("replaces the syncing state with the fix when the key is rejected", () => {
    const viewModel: GuildRaidsViewModel = {
      status: { kind: "neverObserved" },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: false,
      hasRefreshError: true,
      keyIssue: "rejected",
    }
    render(
      <MemoryRouter>
        <GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />
      </MemoryRouter>
    )

    expect(
      screen.queryByTestId("guild-raid-status-never-observed")
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "guildRaids.keyRejected.action" })
    ).toHaveAttribute("href", "/guild/settings/general")
  })

  it("explains a key whose owner left the guild instead of calling it rejected", () => {
    const viewModel: GuildRaidsViewModel = {
      status: { kind: "neverObserved" },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: false,
      hasRefreshError: true,
      keyIssue: "ownerNotInGuild",
    }
    render(
      <MemoryRouter>
        <GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />
      </MemoryRouter>
    )

    expect(
      screen.getByTestId("guild-raid-key-owner-not-in-guild")
    ).toHaveTextContent("guildRaids.keyOwnerNotInGuild.title")
    expect(
      screen.queryByTestId("guild-raid-key-rejected")
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "guildRaids.keyRejected.action" })
    ).toHaveAttribute("href", "/guild/settings/general")
  })

  it("renders the never-observed syncing state", () => {
    const viewModel: GuildRaidsViewModel = {
      status: { kind: "neverObserved" },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: true,
      hasRefreshError: false,
      keyIssue: null,
    }
    render(<GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />)
    expect(
      screen.getByTestId("guild-raid-status-never-observed")
    ).toBeInTheDocument()
  })

  it("renders the no-active-season message", () => {
    const viewModel: GuildRaidsViewModel = {
      status: {
        kind: "noActiveSeason",
        freshness: "fresh",
        observedAtMs: NOW,
        lastGuildSyncSucceededAtMs: NOW,
      },
      liveSeason: null,
      resources: { kind: "unavailable" },
      refresh: vi.fn(),
      isRefreshing: false,
      hasRefreshError: false,
      keyIssue: null,
    }
    render(<GuildRaidStatusRegion isMobile={false} viewModel={viewModel} />)
    expect(
      screen.getByTestId("guild-raid-status-no-active-season")
    ).toBeInTheDocument()
  })

  it("renders the boss card first, followed by the two prime cards in encounter order", () => {
    render(
      <GuildRaidStatusRegion isMobile={false} viewModel={activeViewModel()} />
    )

    expect(screen.getByTestId("guild-raid-status-card")).toBeInTheDocument()
    const cards = screen.getAllByTestId(/guild-raid-(prime|boss)-card/)
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringContaining("Ghazghkull"),
      expect.stringContaining("Gibbascrapz"),
      expect.stringContaining("Tanksmasha"),
    ])
  })

  it("shows the catalog warning banner when the view model flags one", () => {
    render(
      <GuildRaidStatusRegion
        isMobile={false}
        viewModel={activeViewModel({ catalogWarning: true })}
      />
    )
    expect(screen.getByTestId("guild-raid-catalog-warning")).toBeInTheDocument()
  })

  it("omits the right prime slot entirely when the season only has one prime", () => {
    const viewModel = activeViewModel()
    const status = viewModel.status
    if (status.kind !== "active") throw new Error("expected active status")
    const [leftPrime] = status.season.primes

    render(
      <GuildRaidStatusRegion
        isMobile={false}
        viewModel={activeViewModel({
          season: { ...status.season, primes: [leftPrime!] },
        })}
      />
    )

    expect(screen.getAllByTestId("guild-raid-prime-card")).toHaveLength(1)
    expect(screen.getByTestId("guild-raid-boss-card")).toBeInTheDocument()
  })

  it("renders the compact mobile card layout when isMobile is true", () => {
    render(
      <GuildRaidStatusRegion isMobile={true} viewModel={activeViewModel()} />
    )

    // Compact mobile cards drop the season-ends line that only the desktop layout renders.
    expect(
      screen.queryByTestId("guild-raid-season-ends")
    ).not.toBeInTheDocument()
    expect(screen.getByText("Ghazghkull")).toBeInTheDocument()
  })
})
