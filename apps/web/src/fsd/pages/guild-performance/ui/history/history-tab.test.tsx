import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type {
  GuildRaidAccess,
  GuildRaidHistory,
} from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import {
  guildResponse,
  playerRef,
  raidSettingsResponse,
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
import { HistoryTab } from "./history-tab"

type Cells = (number | null)[]
const response = (
  first: number,
  medians: Cells,
  players: [string, Cells, boolean?][],
  unmatched: number[] = []
): GuildRaidHistory => ({
  seasons: medians.map((median, index) => ({
    season: first + index,
    final: index < medians.length - 1,
    startsAt: null,
    endsAt: null,
    matched: !unmatched.includes(first + index),
    median,
    rankedPlayers: median === null ? null : 24,
  })),
  players: players.map(([label, pis, isCaller]) => ({
    player: playerRef(label, isCaller),
    cells: pis.map((pi) => ({
      pi,
      hits: pi === null ? null : 10,
      rank: pi === null ? null : 2,
    })),
  })),
})

const worked = () =>
  response(
    114,
    [0.96, 1],
    [
      ["Abe", [1.17, 1.21], true],
      ["Bo", [0.9, 1.3]],
      ["Cy", [1.4, 1.1]],
      ["Dan", [0.8, 0.7]],
    ]
  )

const renderTab = (
  access: GuildRaidAccess,
  view: { player?: string | null } = {},
  setView = vi.fn()
) => {
  render(
    <RaidPageHarness
      access={access}
      context={{
        setView,
        view: {
          filter: {
            bosses: null,
            encounters: "Boss",
            damage: "Battle",
            kills: "Exclude",
          },
          player: null,
          ...view,
        },
      }}
    >
      <HistoryTab />
    </RaidPageHarness>
  )
  return setView
}
const rows = () =>
  screen
    .getAllByTestId("history-row")
    .map((row) =>
      [
        within(row).getByRole("rowheader"),
        ...within(row).getAllByRole("cell"),
      ].map((cell) => cell.textContent)
    )
const lineStyles = () =>
  screen.getAllByTestId("history-line").map((line) => line.dataset.line)

beforeEach(() => {
  api.guild.mockReset().mockResolvedValue(guildResponse("WholeGuild"))
  api.settings.mockReset().mockResolvedValue(raidSettingsResponse())
  api.history.mockReset().mockResolvedValue(worked())
})

afterEach(() => vi.unstubAllGlobals())

describe("History", () => {
  it("highlights the newest season's top three by name, the others grey", async () => {
    renderTab("WholeGuild")

    await screen.findByTestId("history-chart")
    expect(lineStyles()).toEqual(["other", "median", "2", "1", "0"])
    expect(
      screen.getAllByTestId("history-line-name").map((name) => name.textContent)
    ).toEqual(["Bo", "Abe", "Cy"])
    // Without a player the table lists the median.
    expect(rows()).toEqual([
      ["115Live", "1.00", "+0.04"],
      ["114", "0.96", "—"],
    ])
    expect(
      screen.getByText(
        "No boss is picked, so each season uses its own automatic pick."
      )
    ).toBeInTheDocument()
  })

  it("follows the shared player pick, and changes it", async () => {
    const user = userEvent.setup()
    const setView = renderTab("WholeGuild", { player: "id-Abe" })

    await screen.findByTestId("history-chart")
    expect(lineStyles().at(-1)).toBe("primary")
    expect(rows()[0]).toEqual(["115Live", "1.21", "+0.04", "10", "2nd of 24"])
    await user.click(
      within(screen.getByTestId("history-player")).getByRole("combobox")
    )
    await user.click(await screen.findByRole("option", { name: "Bo" }))
    expect(setView).toHaveBeenCalledWith({ player: "id-Bo" })
  })

  it("offers Retry when a hidden page turns out to be visible again", async () => {
    const user = userEvent.setup()
    api.history.mockRejectedValueOnce(
      new ApiError(403, "hidden", { issueCode: "guildRaidPageHidden" })
    )
    renderTab("WholeGuild")

    await user.click(await screen.findByRole("button", { name: "Retry" }))
    expect(await screen.findByTestId("history-chart")).toBeInTheDocument()
  })

  it("tells a Member without a hit in the filter why only the median shows", async () => {
    api.history.mockResolvedValue(response(114, [0.96, 1], []))
    renderTab("OwnAndAggregates")
    expect(await screen.findByTestId("history-own-missing")).toHaveTextContent(
      "None of your hits match these filters"
    )
    expect(lineStyles()).toEqual(["median"])
  })

  it("gives a Member their own line and the median, without select, rank or others", async () => {
    api.history.mockResolvedValue(
      response(114, [0.96, 1], [["Abe", [1.17, 1.21], true]])
    )
    renderTab("OwnAndAggregates")

    await screen.findByTestId("history-chart")
    expect(lineStyles()).toEqual(["median", "primary"])
    expect(screen.queryByTestId("history-player")).toBeNull()
    expect(rows()[0]).toEqual(["115Live", "1.21", "+0.04", "10"])
    const legend = within(screen.getByTestId("history-legend"))
    expect(
      legend.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual(["Abe", "Guild median"])
  })

  it("gives an unconfirmed member the median alone", async () => {
    api.history.mockResolvedValue(response(114, [0.96, 1], []))
    renderTab("GuildAggregates")

    await screen.findByTestId("history-chart")
    expect(lineStyles()).toEqual(["median"])
    expect(rows()[0]).toEqual(["115Live", "1.00", "+0.04"])
  })

  it("shows a season on pointing at it, and lets go when the pointer leaves", async () => {
    const user = userEvent.setup()
    renderTab("WholeGuild", { player: "id-Abe" })

    await user.hover(await screen.findByTestId("history-season-114"))
    const tooltip = within(screen.getByTestId("history-tooltip"))
    expect(tooltip.getByText("Season 114")).toBeInTheDocument()
    expect(tooltip.getByText("1.17")).toBeInTheDocument()
    expect(tooltip.getByText("0.96")).toBeInTheDocument()
    expect(tooltip.getByText("2nd of 24")).toBeInTheDocument()
    await user.unhover(screen.getByTestId("history-season-114"))
    expect(screen.queryByTestId("history-tooltip")).toBeNull()
  })

  it("pins a season on a press until a press elsewhere", async () => {
    const user = userEvent.setup()
    renderTab("WholeGuild", { player: "id-Abe" })

    await user.click(await screen.findByTestId("history-season-114"))
    await user.hover(screen.getByTestId("history-season-115"))
    expect(screen.getByTestId("history-tooltip")).toHaveTextContent(
      "Season 114"
    )
    await user.click(screen.getByTestId("history-table"))
    expect(screen.queryByTestId("history-tooltip")).toBeNull()
  })

  it("moves by the arrow keys, announces the season, and lets go on Escape", async () => {
    const user = userEvent.setup()
    renderTab("WholeGuild", { player: "id-Abe" })

    const chart = await screen.findByRole("slider", {
      name: "Performance index by season, chart",
    })
    chart.focus()
    await user.keyboard("{ArrowLeft}")
    expect(chart).toHaveAttribute("aria-valuenow", "114")
    expect(chart).toHaveAttribute(
      "aria-valuetext",
      "Season 114: Abe 1.17, 2nd of 24; Guild median 0.96"
    )
    expect(chart).toHaveAccessibleDescription(/114/)
    await user.keyboard("{Enter}{ArrowRight}")
    expect(screen.getByTestId("history-tooltip")).toHaveTextContent(
      "Season 115"
    )
    await user.keyboard("{Escape}")
    expect(screen.queryByTestId("history-tooltip")).toBeNull()
  })

  it("draws a missed season as a gap and says No hits", async () => {
    const user = userEvent.setup()
    api.history.mockResolvedValue(
      response(112, [1, 1, 1], [["Abe", [1.1, null, 1.17], true]])
    )
    renderTab("OwnAndAggregates")

    await user.hover(await screen.findByTestId("history-season-113"))
    expect(screen.getByTestId("history-tooltip")).toHaveTextContent("No hits")
    expect(rows().map((row) => row.slice(0, 3))).toEqual([
      ["114Live", "1.17", "+0.07"],
      ["113", "—", "—"],
      ["112", "1.10", "—"],
    ])
  })

  it("keeps a season the filter has no hits in on the axis, in other words than a miss", async () => {
    api.history.mockResolvedValue(
      response(112, [1, null, 1], [["Abe", [1.1, null, 1.17], true]], [113])
    )
    renderTab("OwnAndAggregates")

    expect(await screen.findByTestId("history-no-match")).toHaveTextContent(
      "No hits match this filter"
    )
    expect(rows()[1]).toEqual(["113", "No hits match this filter"])
  })

  it("says history builds up with one stored season", async () => {
    api.history.mockResolvedValue(response(115, [1], [["Abe", [1.1], true]]))
    renderTab("OwnAndAggregates")
    expect(
      await screen.findByText("History builds up as seasons finish")
    ).toBeInTheDocument()
  })

  it("offers to clear a filter no season matches", async () => {
    const user = userEvent.setup()
    api.history.mockResolvedValue(response(114, [null, null], [], [114, 115]))
    const setView = renderTab("WholeGuild")

    const empty = within(await screen.findByTestId("gp-empty-filter"))
    await user.click(empty.getByRole("button"))
    expect(setView).toHaveBeenCalledWith({ filter: expect.anything() })
    expect(screen.queryByTestId("history-chart")).toBeNull()
  })

  it("shows its skeleton while loading, and an error with Retry", async () => {
    const user = userEvent.setup()
    api.history.mockRejectedValueOnce(new ApiError(500, "down"))
    renderTab("WholeGuild")
    expect(screen.getByTestId("history-skeleton")).toBeInTheDocument()

    const error = within(await screen.findByTestId("gp-load-error"))
    await user.click(error.getByRole("button", { name: "Retry" }))
    expect(await screen.findByTestId("history-chart")).toBeInTheDocument()
  })

  it("leaves out every other label of 12 seasons on a phone, keeping the newest", async () => {
    setViewportWidth(390)
    const ones = Array.from({ length: 12 }, () => 1)
    api.history.mockResolvedValue(response(104, ones, [["Abe", ones, true]]))
    renderTab("OwnAndAggregates")

    await screen.findByTestId("history-chart")
    expect(
      screen
        .getAllByTestId("history-season-label")
        .map((label) => label.textContent)
    ).toEqual(["105", "107", "109", "111", "113", "115"])
  })
})
