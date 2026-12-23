import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildRaidAccess } from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import {
  guildResponse,
  playerRef,
  raidSettingsResponse,
  READY_AS_OF,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { render, screen, within } from "@/test/render"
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
import { OverviewTab } from "../overview/overview-tab"

const renderTab = (access: GuildRaidAccess) =>
  render(
    <RaidPageHarness access={access}>
      <OverviewTab />
    </RaidPageHarness>
  )
const roster = () =>
  screen
    .getAllByTestId("readiness-row")
    .map((row) => within(row).getAllByText(/^[A-Z]\w*$/)[0]?.textContent)

const own = { player: playerRef("Me", true) }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(READY_AS_OF))
  api.guild.mockReset().mockResolvedValue(guildResponse("WholeGuild"))
  api.settings.mockReset().mockResolvedValue(raidSettingsResponse())
  // The boss card reads on its own, and has its own tests.
  api.status.mockReset().mockReturnValue(new Promise(() => {}))
  api.summary.mockReset().mockReturnValue(new Promise(() => {}))
  api.refresh.mockReset().mockReturnValue(new Promise(() => {}))
  api.readiness.mockReset().mockResolvedValue(
    readinessResponse([
      readinessRowOf("Evan", null, { state: "NoData" }),
      readinessRowOf("Bo", 1),
      readinessRowOf("Dan", null, { state: "NotShared" }),
      readinessRowOf("Cy", 2, {
        compIds: ["Neuro"],
        burned: { least: 3.71, most: 3.71 },
      }),
      readinessRowOf("Abe", 3),
    ])
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("The Overview's readiness", () => {
  it("shows the worked example's tiles with the capped by name", async () => {
    renderTab("WholeGuild")

    const tokens = within(await screen.findByTestId("readiness-tile-tokens"))
    expect(tokens.getByText("41–43 / 72")).toBeInTheDocument()
    expect(
      tokens.getByText("41–43 of the 63 slots we can see")
    ).toBeInTheDocument()
    expect(tokens.getByText("−3 not shared")).toBeInTheDocument()
    expect(tokens.getByText("−6 no data")).toBeInTheDocument()
    const bombs = within(screen.getByTestId("readiness-tile-bombs"))
    expect(bombs.getByText("9")).toBeInTheDocument()
    expect(bombs.getByText("of 23 players")).toBeInTheDocument()
    expect(
      bombs.getByText("9 bombs: 126.00K–162.00K damage, 144.00K on average")
    ).toBeInTheDocument()
    expect(
      bombs.getByText(
        "4 usually active now: 56.00K–72.00K damage, 64.00K on average"
      )
    ).toBeInTheDocument()
    expect(bombs.getByText("2 assumed")).toBeInTheDocument()
    const capped = within(screen.getByTestId("readiness-tile-capped"))
    expect(capped.getByText("3")).toHaveClass("text-destructive")
    expect(capped.getByText("Abe")).toBeInTheDocument()
    expect(capped.getByText("27 burned in season 116")).toBeInTheDocument()
  })

  it("drops the chips when everyone shares, and stays neutral when nobody is capped", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([], {
        tokenSlots: 63,
        tokenSlotsNotShared: 0,
        tokenSlotsNoData: 0,
        cappedPlayers: 0,
      })
    )
    renderTab("WholeGuild")

    const tokens = within(await screen.findByTestId("readiness-tile-tokens"))
    expect(tokens.getByText("Held across the roster")).toBeInTheDocument()
    expect(tokens.queryByRole("button")).toBeNull()
    const capped = within(screen.getByTestId("readiness-tile-capped"))
    expect(capped.getByText("Nobody capped")).toBeInTheDocument()
    expect(capped.getByText("0")).not.toHaveClass("text-destructive")
  })

  it("lists the capped first and says why a row has no figures", async () => {
    renderTab("WholeGuild")

    await screen.findByTestId("readiness-table")
    expect(roster()).toEqual(["Abe", "Cy", "Bo", "Dan", "Evan"])
    const [abe, cy, , dan, evan] = screen.getAllByTestId("readiness-row")
    expect(within(abe!).getByText("capped")).toBeInTheDocument()
    expect(within(abe!).getByText("Full")).toBeInTheDocument()
    expect(within(cy!).getByText("2/3")).toBeInTheDocument()
    expect(within(cy!).getByText("in 4h 12m")).toBeInTheDocument()
    expect(within(cy!).getByText("3.7")).toBeInTheDocument()
    expect(within(cy!).getByRole("button", { name: "Neuro" })).toBeVisible()
    expect(
      within(dan!).getByText("Not shared · counts in no tile")
    ).toBeInTheDocument()
    expect(
      within(evan!).getByText(
        "No token data · no recent sync and no raid hits read"
      )
    ).toBeInTheDocument()
  })

  it("shows a range while a player's hits don't settle the count", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Evan", null, {
          tokens: {
            current: 1,
            atMost: 2,
            max: 3,
            nextAt: null,
            regenSeconds: 43_200,
          },
        }),
      ])
    )
    renderTab("WholeGuild")

    const row = within(await screen.findByTestId("readiness-row"))
    expect(row.getByText("1–2/3")).toBeInTheDocument()
    expect(row.queryByText("capped")).toBeNull()
    expect(
      row.getByRole("button", {
        name: "Evan, No recent sync, worked out from raid hits",
      })
    ).toBeInTheDocument()
  })

  it("sorts by a pressed header, and a third press restores the default order", async () => {
    const user = userEvent.setup()
    renderTab("WholeGuild")
    await screen.findByTestId("readiness-table")

    const header = screen.getByRole("button", { name: "Player" })
    await user.click(header)
    expect(roster()).toEqual(["Abe", "Bo", "Cy", "Dan", "Evan"])
    expect(
      screen.getByRole("columnheader", { name: "Player" })
    ).toHaveAttribute("aria-sort", "ascending")
    await user.click(header)
    await user.click(header)
    expect(roster()).toEqual(["Abe", "Cy", "Bo", "Dan", "Evan"])
  })

  it("shows an opted-out caller their own figures and the way to share again", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([
        readinessRowOf("Me", 2, { ...own, state: "NotShared" }),
      ])
    )
    renderTab("OwnAndAggregates")

    const row = within(await screen.findByTestId("readiness-row"))
    expect(row.getByText("2/3")).toBeInTheDocument()
    expect(row.getByText("Only you see this")).toBeInTheDocument()
    expect(screen.getByTestId("readiness-hide")).toHaveTextContent(
      "Share my readiness"
    )
  })

  it("gives a Member the tiles without names, their own row and the opt-out link", async () => {
    api.readiness.mockResolvedValue(
      readinessResponse([readinessRowOf("Me", 3, own)])
    )
    renderTab("OwnAndAggregates")

    const capped = within(await screen.findByTestId("readiness-tile-capped"))
    expect(capped.getByText("Wasting regeneration")).toBeInTheDocument()
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(1)
    const link = screen.getByTestId("readiness-hide")
    expect(link).toHaveTextContent("Hide my readiness")
    expect(link).toHaveAttribute("href", "/guild/settings/personal")
  })

  it("shows the tiles alone while unconfirmed, and the row alone at Own hits only", async () => {
    api.readiness.mockResolvedValue(readinessResponse([]))
    const { unmount } = renderTab("GuildAggregates")
    expect(await screen.findByTestId("readiness-tiles")).toBeInTheDocument()
    expect(screen.queryByTestId("readiness-row")).toBeNull()
    expect(screen.queryByTestId("readiness-hide")).toBeNull()
    unmount()

    api.readiness.mockResolvedValue(
      readinessResponse([readinessRowOf("Me", 1, own)], null)
    )
    renderTab("Own")
    expect(await screen.findByTestId("readiness-row")).toBeInTheDocument()
    expect(screen.queryByTestId("readiness-tiles")).toBeNull()
  })

  it("offers Retry when the read fails", async () => {
    const user = userEvent.setup()
    api.readiness.mockRejectedValueOnce(new ApiError(500, "down"))
    renderTab("WholeGuild")

    const error = await screen.findByTestId("gp-load-error")
    await user.click(within(error).getByRole("button", { name: "Retry" }))
    expect(await screen.findByTestId("readiness-table")).toBeInTheDocument()
  })
})

describe("The Overview's readiness on mobile", () => {
  beforeEach(() => setViewportWidth(390))

  it("shows 10 compact rows, then the rest on demand", async () => {
    const user = userEvent.setup()
    api.readiness.mockResolvedValue(
      readinessResponse(
        Array.from({ length: 24 }, (_, index) =>
          readinessRowOf(`P${String(index).padStart(2, "0")}`, 2)
        )
      )
    )
    renderTab("WholeGuild")

    await screen.findByTestId("readiness-list")
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(10)
    await user.click(
      screen.getByRole("button", { name: "Show 14 more players" })
    )
    expect(screen.getAllByTestId("readiness-row")).toHaveLength(24)
  })

  it("names the bomb icon, and opens a row's bomb countdown, teams and sync time", async () => {
    const user = userEvent.setup()
    api.readiness.mockResolvedValue(
      readinessResponse([readinessRowOf("Bo", 1, { compIds: ["Neuro"] })])
    )
    renderTab("WholeGuild")

    const row = await screen.findByTestId("readiness-row")
    expect(
      within(row).getByRole("img", { name: "Bomb: Not ready" })
    ).toBeInTheDocument()
    await user.click(row)
    const details = within(await screen.findByTestId("readiness-details"))
    expect(details.getByText("in 10h")).toBeInTheDocument()
    expect(details.getByText("Neuro")).toBeInTheDocument()
    expect(details.getByText(/^Synced 3/)).toBeInTheDocument()
  })
})
