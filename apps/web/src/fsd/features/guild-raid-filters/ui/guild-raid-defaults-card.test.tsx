import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"

const { api } = vi.hoisted(() => ({
  api: { settings: vi.fn(), save: vi.fn(), summary: vi.fn() },
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))
vi.mock("@/entities/raid-boss", () => ({
  useRaidBossDisplay: () => ({
    name: (id: string) => id,
    hasName: () => true,
    portrait: () => undefined,
  }),
  RaidBossPortrait: () => <span />,
}))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path === "/api/v1/guild/raid/settings") {
        return call.method === "PUT" ? api.save(call.body) : api.settings()
      }
      if (call.path.endsWith("/summary")) return api.summary(call.params)
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { DEFAULT_GUILD_TOKENS } from "@/entities/guild-raid/setting"
import { ApiError } from "@/shared/api"

import { GuildRaidDefaultsCard } from "./guild-raid-defaults-card"

type Settings = {
  firstPage: { leaders: string; members: string }
  hiddenPages: { officers: string[]; members: string[] }
  privacy: { teamMinimumPlayers: number; showNames: boolean }
  defaultFilter: {
    bosses: { bossId: string; difficulty: string }[] | null
    encounters: string
    damage: string
    kills: string
  }
  tokens: typeof DEFAULT_GUILD_TOKENS
  revision: number
  updatedAt: string | null
  updatedBy: { playerId: string; label: string | null } | null
}

const stored = (overrides: Partial<Settings> = {}): Settings => ({
  firstPage: { leaders: "overview", members: "yourOverview" },
  hiddenPages: { officers: [], members: ["overview"] },
  privacy: { teamMinimumPlayers: 3, showNames: false },
  defaultFilter: {
    bosses: null,
    encounters: "Boss",
    damage: "Battle",
    kills: "Exclude",
  },
  tokens: DEFAULT_GUILD_TOKENS,
  revision: 3,
  updatedAt: null,
  updatedBy: null,
  ...overrides,
})

/** The PUT body back as the stored settings, one revision on, saved by Kaela. */
const echo = (body: Omit<Settings, "updatedAt" | "updatedBy">) => ({
  ...body,
  revision: body.revision + 1,
  updatedAt: "2026-11-30T14:05:00Z",
  updatedBy: { playerId: "p-1", label: "Kaela" },
})

const latestSeason = {
  season: 114,
  seasons: [{ season: 114, final: false, startsAt: null, endsAt: null }],
  filter: {
    bosses: [{ bossId: "magnus", difficulty: "Mythic" }],
    automatic: true,
    encounters: "Boss",
    damage: "Battle",
    kills: "Exclude",
  },
  availableBosses: [
    { bossId: "magnus", difficulty: "Legendary", set: 2 },
    { bossId: "magnus", difficulty: "Mythic", set: 2 },
  ],
}

beforeEach(() => {
  api.settings.mockReset().mockResolvedValue(stored())
  api.save.mockReset().mockImplementation(async (body) => echo(body))
  api.summary.mockReset().mockResolvedValue(latestSeason)
})

const card = () => screen.getByTestId("guild-raid-defaults")

async function pickPage(group: "leaders" | "members", page: string) {
  await userEvent.click(
    await screen.findByTestId(`guild-raid-first-page-${group}`)
  )
  await userEvent.click(
    screen.getByRole("option", { name: `guild.raidDefaults.pages.${page}` })
  )
}

describe("GuildRaidDefaultsCard", () => {
  it("shows a stored page the app has not built as coming soon, and Not changed yet", async () => {
    // A page a newer API knows and this app doesn't.
    api.settings.mockResolvedValue({
      ...stored(),
      firstPage: { leaders: "scores", members: "yourOverview" },
    })
    render(<GuildRaidDefaultsCard />)

    expect(
      await screen.findByTestId("guild-raid-first-page-leaders")
    ).toHaveTextContent(
      'guild.raidDefaults.firstPage.comingSoon {"page":"guild.raidDefaults.pages.scores"}'
    )
    // The whole label: the old "coming soon" wording contains this key too.
    expect(
      screen.getByTestId("guild-raid-first-page-members")
    ).toHaveTextContent(/^guild\.raidDefaults\.pages\.yourOverview$/)
    expect(screen.getByTestId("guild-raid-defaults-changed")).toHaveTextContent(
      "guild.raidDefaults.notChanged"
    )
    expect(
      within(card()).queryByRole("button", { name: /save/i })
    ).not.toBeInTheDocument()
  })

  it("saves the Members' first page at once and shows who changed it", async () => {
    render(<GuildRaidDefaultsCard />)

    await pickPage("members", "loops")

    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        revision: 3,
        firstPage: { leaders: "overview", members: "loops" },
        hiddenPages: stored().hiddenPages,
        privacy: stored().privacy,
        defaultFilter: stored().defaultFilter,
        tokens: stored().tokens,
      })
    )
    await waitFor(() =>
      expect(
        screen.getByTestId("guild-raid-defaults-changed")
      ).toHaveTextContent(/guild\.raidDefaults\.lastChanged .*"name":"Kaela"/)
    )
    expect(
      screen.getByTestId("guild-raid-first-page-members")
    ).toHaveTextContent("guild.raidDefaults.pages.loops")
  })

  it("saves quick changes one after another, each on the revision the last one returned", async () => {
    let release: () => void = () => {}
    api.save.mockImplementationOnce(
      (body) =>
        new Promise((resolve) => {
          release = () => resolve(echo(body))
        })
    )
    render(<GuildRaidDefaultsCard />)

    await pickPage("members", "loops")
    await userEvent.click(screen.getByRole("switch", { name: "filters.kills" }))
    expect(screen.getByRole("switch", { name: "filters.kills" })).toBeChecked()
    expect(api.save).toHaveBeenCalledTimes(1)

    release()

    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(2))
    expect(api.save.mock.calls[1]?.[0]).toEqual({
      revision: 4,
      firstPage: { leaders: "overview", members: "loops" },
      hiddenPages: stored().hiddenPages,
      privacy: stored().privacy,
      defaultFilter: { ...stored().defaultFilter, kills: "Include" },
      tokens: stored().tokens,
    })
  })

  it("hides a page from a role group and shows it again, keeping the others", async () => {
    render(<GuildRaidDefaultsCard />)

    const loopsForMembers = await screen.findByTestId(
      "guild-raid-visibility-loops-members"
    )
    expect(loopsForMembers).toBeChecked()
    expect(
      screen.queryByTestId("guild-raid-visibility-yourOverview-members")
    ).not.toBeInTheDocument()

    await userEvent.click(loopsForMembers)

    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        expect.objectContaining({
          hiddenPages: { officers: [], members: ["overview", "loops"] },
        })
      )
    )
    expect(
      screen.getByTestId("guild-raid-visibility-loops-members")
    ).not.toBeChecked()
    expect(
      screen.getByTestId("guild-raid-visibility-loops-officers")
    ).toBeChecked()

    await userEvent.click(
      screen.getByTestId("guild-raid-visibility-loops-members")
    )
    await waitFor(() =>
      expect(api.save).toHaveBeenLastCalledWith(
        expect.objectContaining({
          hiddenPages: { officers: [], members: ["overview"] },
        })
      )
    )
  })

  it("saves the team minimum and showing names", async () => {
    render(<GuildRaidDefaultsCard />)

    await userEvent.click(await screen.findByTestId("guild-raid-team-minimum"))
    await userEvent.click(
      await screen.findByRole("option", {
        name: "guild.raidDefaults.privacy.everyTeam",
      })
    )
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith(
        expect.objectContaining({
          privacy: { teamMinimumPlayers: 1, showNames: false },
        })
      )
    )

    await userEvent.click(screen.getByTestId("guild-raid-show-names"))
    await waitFor(() =>
      expect(api.save).toHaveBeenLastCalledWith(
        expect.objectContaining({
          privacy: { teamMinimumPlayers: 1, showNames: true },
        })
      )
    )
    expect(screen.getByTestId("guild-raid-show-names")).toBeChecked()
  })

  it("puts the previous value back when a save fails", async () => {
    api.save.mockRejectedValue(new ApiError(500, "down"))
    render(<GuildRaidDefaultsCard />)

    const kills = await screen.findByRole("switch", { name: "filters.kills" })
    await userEvent.click(kills)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidDefaults.saveFailed"
    )
    expect(
      screen.getByRole("switch", { name: "filters.kills" })
    ).not.toBeChecked()
  })

  it("shows another leader's values after a conflict", async () => {
    api.save.mockRejectedValue(
      new ApiError(409, "conflict", { issueCode: "concurrency" })
    )
    render(<GuildRaidDefaultsCard />)
    await screen.findByTestId("guild-raid-first-page-members")
    api.settings.mockResolvedValue(
      stored({
        revision: 4,
        firstPage: { leaders: "damage", members: "leaderboard" },
        updatedAt: "2026-11-30T14:00:00Z",
        updatedBy: { playerId: "p-2", label: "Varro" },
      })
    )

    await pickPage("members", "loops")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidDefaults.conflict"
    )
    await waitFor(() =>
      expect(
        screen.getByTestId("guild-raid-first-page-members")
      ).toHaveTextContent("guild.raidDefaults.pages.leaderboard")
    )
  })

  it("seeds Custom with the latest season's automatic pick and saves it", async () => {
    render(<GuildRaidDefaultsCard />)

    const custom = () =>
      screen.getByRole("radio", { name: "guild.raidDefaults.bosses.custom" })
    // Custom unblocks once the latest season's bosses are in.
    await waitFor(() => expect(custom()).not.toHaveAttribute("aria-disabled"))
    await userEvent.click(custom())

    await waitFor(() =>
      expect(api.save.mock.lastCall?.[0].defaultFilter.bosses).toEqual([
        { bossId: "magnus", difficulty: "Mythic" },
      ])
    )
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(1)
  })

  it("keeps Custom out of reach without a stored season, and every other field works", async () => {
    api.summary.mockRejectedValue(
      new ApiError(404, "none", { issueCode: "guildRaidSeasonNotFound" })
    )
    render(<GuildRaidDefaultsCard />)

    await waitFor(() =>
      expect(
        within(card()).getByText("guild.raidDefaults.bosses.noSeason")
      ).toBeInTheDocument()
    )
    await userEvent.click(
      screen.getByRole("radio", { name: "guild.raidDefaults.bosses.custom" })
    )
    expect(api.save).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole("switch", { name: "filters.kills" }))
    await waitFor(() =>
      expect(api.save.mock.lastCall?.[0].defaultFilter.kills).toBe("Include")
    )
  })

  it("says the stored season has no boss hit yet when its automatic pick is empty", async () => {
    api.summary.mockResolvedValue({
      ...latestSeason,
      season: 115,
      filter: { ...latestSeason.filter, bosses: [] },
      availableBosses: [],
    })
    render(<GuildRaidDefaultsCard />)

    expect(
      await within(card()).findByText(
        'guild.raidDefaults.bosses.noBossHits {"season":115}'
      )
    ).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole("radio", { name: "guild.raidDefaults.bosses.custom" })
    )
    expect(api.save).not.toHaveBeenCalled()
  })
})
