import { MemoryRouter } from "react-router"
import { replacePlayerDataChunk } from "@workspace/player-data/testing"
import { afterEach, describe, expect, it, vi } from "vitest"

import { spyOnIndexedDbReads } from "@/test/fixtures/indexeddb-failure"
import { render, screen } from "@/test/render"

import { RightNowTokenChips } from "../phone/right-now-token-chips"
import { TokenAvailability } from "./token-availability"
import { storedPreference, writePreference } from "@/shared/lib"

function bucket(
  overrides: Partial<{
    current: number
    max: number
    nextTokenInSeconds: number
  }> = {}
) {
  return {
    current: 3,
    max: 5,
    nextTokenInSeconds: 1200,
    regenDelayInSeconds: 3600,
    ...overrides,
  }
}

const NOW = Date.parse("2026-07-12T12:00:00.000Z")

// Stores the "live-progress" chunk as a sync observed at `observedAtMs` would.
function seedLiveProgress(liveProgress: unknown, observedAtMs = NOW) {
  return replacePlayerDataChunk("live-progress", liveProgress, {
    key: "live-progress",
    hash: "live-progress-test",
    schemaVersion: 1,
    updatedAt: new Date(observedAtMs).toISOString(),
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("TokenAvailability", () => {
  it("shows a loading state while player data has not resolved", () => {
    render(<TokenAvailability />)

    expect(screen.getByTestId("token-availability-loading")).toHaveTextContent(
      "Loading token status…"
    )
  })

  it("holds a row of rings while loading when this device showed tokens last time", () => {
    writePreference(storedPreference("home", "tokenCount"), 4)

    render(<TokenAvailability />)

    const loading = screen.getByTestId("token-availability-loading")
    expect(loading).toHaveTextContent("Loading token status…")
    expect(
      loading.querySelectorAll('[data-slot="skeleton"].rounded-full')
    ).toHaveLength(4)
    writePreference(storedPreference("home", "tokenCount"), undefined)
  })

  it("shows an empty state, not loading forever, when the account has never synced", async () => {
    // A never-synced account has no "live-progress" chunk at all (`usePlayerChunk` yields `null`);
    // this asserts that resolved-null case renders the empty state instead of loading forever.
    render(<TokenAvailability />)

    expect(
      await screen.findByTestId("token-availability-empty")
    ).toHaveTextContent("No token data available yet.")
    expect(
      screen.queryByTestId("token-availability-loading")
    ).not.toBeInTheDocument()
  })

  it("shows the local read failure with Retry when player data cannot be read", async () => {
    const reads = spyOnIndexedDbReads()
    reads.fail("tacticus-planner-player-data")

    render(<TokenAvailability />)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't read this data from your device."
    )
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument()
  })

  it("shows an empty state when no token type has data", async () => {
    await seedLiveProgress({
      gameModeTokens: {
        arena: null,
        guildRaid: null,
        onslaught: null,
        salvageRun: null,
      },
    })

    render(<TokenAvailability />)

    expect(
      await screen.findByTestId("token-availability-empty")
    ).toBeInTheDocument()
  })

  it("renders a row per available token type and omits missing ones", async () => {
    await seedLiveProgress({
      gameModeTokens: {
        arena: bucket(),
        guildRaid: {
          tokens: bucket(),
          bombTokens: bucket({ current: 1, max: 1 }),
        },
        onslaught: null,
        salvageRun: bucket(),
      },
    })

    render(<TokenAvailability />)

    expect(await screen.findByTestId("token-row-arena")).toBeInTheDocument()
    expect(screen.getByTestId("token-row-guildRaid")).toBeInTheDocument()
    expect(screen.getByTestId("token-row-bombTokens")).toBeInTheDocument()
    expect(screen.getByTestId("token-row-salvageRun")).toBeInTheDocument()
    expect(screen.queryByTestId("token-row-onslaught")).not.toBeInTheDocument()
  })

  it("shows a pending token's exact countdown without a relative-time label", async () => {
    const dateNowSpy = vi.spyOn(Date, "now").mockReturnValue(NOW)
    await seedLiveProgress(
      {
        gameModeTokens: {
          arena: bucket({ nextTokenInSeconds: 1200 }),
          guildRaid: null,
          onslaught: null,
          salvageRun: null,
        },
      },
      NOW - 300_000
    )

    render(<TokenAvailability />)

    const row = await screen.findByTestId("token-row-arena")
    expect(row).toHaveTextContent("0:15:00")
    expect(row).not.toHaveTextContent(/Next in/)
    // 1,200 s to the next token + 1 × 3,600 s for the last − 300 s since the sync = 1h 15m.
    expect(screen.getByTestId("token-full-in-arena")).toHaveTextContent(
      "Full in 1h 15m"
    )
    dateNowSpy.mockRestore()
  })

  it("styles a capped token distinctly from a counting-down one", async () => {
    await seedLiveProgress({
      gameModeTokens: {
        arena: bucket({ current: 5, max: 5 }),
        guildRaid: null,
        onslaught: null,
        salvageRun: null,
      },
    })

    render(<TokenAvailability />)

    const row = await screen.findByTestId("token-row-arena")
    expect(row).toHaveTextContent("Capped")
    expect(row).toHaveAttribute("data-capped", "true")
    expect(screen.queryByTestId("token-full-in-arena")).toBeNull()
    // No pulsing: a capped ring is marked by color and the "Capped" label alone.
    expect(row.querySelector(".animate-pulse")).toBeNull()
  })

  it("does not apply capped styling to a token still counting down", async () => {
    await seedLiveProgress({
      gameModeTokens: {
        arena: bucket({ current: 1, max: 5 }),
        guildRaid: null,
        onslaught: null,
        salvageRun: null,
      },
    })

    render(<TokenAvailability />)

    const row = await screen.findByTestId("token-row-arena")
    expect(row).toHaveAttribute("data-capped", "false")
    expect(row).not.toHaveTextContent("Capped")
  })
})

describe("RightNowTokenChips (phone Home)", () => {
  it("shows a chip per token type, capped first, counts the capped ones, and links the ones with a page", async () => {
    await seedLiveProgress({
      gameModeTokens: {
        arena: bucket({ current: 15, max: 15 }),
        guildRaid: {
          tokens: bucket(),
          bombTokens: bucket({ current: 1, max: 1 }),
        },
        onslaught: null,
        salvageRun: bucket(),
      },
    })

    render(
      <MemoryRouter>
        <RightNowTokenChips />
      </MemoryRouter>
    )

    const arena = await screen.findByTestId("token-chip-arena")
    expect(arena).toHaveAttribute("data-capped", "true")
    expect(arena).toHaveTextContent("15/15Capped")
    expect(arena.tagName).toBe("DIV")
    // A short name to fit the tile, the full one for screen readers.
    const bombs = screen.getByTestId("token-chip-bombTokens")
    expect(screen.getByText("Bombs")).toHaveAttribute("aria-hidden", "true")
    expect(bombs).toHaveTextContent("Bomb tokens")
    expect(screen.getByTestId("token-chip-guildRaid")).toHaveAttribute(
      "href",
      "/dailies/guild-raids"
    )
    expect(
      screen
        .getAllByTestId(/^token-chip-/)
        .map((chip) => chip.getAttribute("data-testid"))
    ).toEqual([
      "token-chip-arena",
      "token-chip-bombTokens",
      "token-chip-guildRaid",
      "token-chip-salvageRun",
    ])
    expect(screen.getByTestId("home-right-now-capped")).toHaveTextContent(
      "2 capped"
    )
  })

  it("holds as many tiles as last time while loading, and one full-width row when there were none", () => {
    writePreference(storedPreference("home", "tokenCount"), 4)
    const { unmount } = render(
      <MemoryRouter>
        <RightNowTokenChips />
      </MemoryRouter>
    )
    const tiles = screen.getByTestId("token-availability-loading")
    expect(tiles).toHaveClass("grid-cols-5")
    expect(tiles.querySelectorAll('[aria-hidden="true"]')).toHaveLength(4)
    unmount()

    writePreference(storedPreference("home", "tokenCount"), 0)
    render(
      <MemoryRouter>
        <RightNowTokenChips />
      </MemoryRouter>
    )
    const row = screen.getByTestId("token-availability-loading")
    expect(row).toHaveTextContent("Loading token status…")
    expect(row).not.toHaveClass("grid")
    expect(row.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
  })

  it("lays all five tokens out in one row of equal columns, without a carousel", async () => {
    await seedLiveProgress(
      {
        gameModeTokens: {
          arena: bucket({ nextTokenInSeconds: 60 }),
          guildRaid: { tokens: bucket(), bombTokens: bucket() },
          onslaught: bucket(),
          salvageRun: bucket(),
        },
      },
      Date.now() - 120_000
    )

    render(
      <MemoryRouter>
        <RightNowTokenChips />
      </MemoryRouter>
    )

    const row = await screen.findByRole("list", { name: "Token availability" })
    expect(row).toHaveClass("grid", "grid-cols-5")
    expect(row).not.toHaveClass("overflow-x-auto")
    expect(row.children).toHaveLength(5)
    // The next token came since the sync: the short "Ready", not a countdown.
    expect(screen.getByTestId("token-chip-arena")).toHaveTextContent(
      /3\/5Ready$/
    )
  })
})
