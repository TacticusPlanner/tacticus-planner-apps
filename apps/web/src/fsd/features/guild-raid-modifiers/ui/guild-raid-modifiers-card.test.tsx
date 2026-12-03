import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"

const { api } = vi.hoisted(() => ({
  api: { modifiers: vi.fn(), save: vi.fn(), summary: vi.fn() },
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
    encounterName: (id: string) => id,
    hasName: () => true,
    portrait: () => undefined,
  }),
  EncounterIcon: ({ unitSetId }: { unitSetId: string }) => (
    <span data-portrait={unitSetId} />
  ),
}))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path.endsWith("/modifiers")) {
        return call.method === "PUT"
          ? api.save(call.params?.path?.season, call.body)
          : api.modifiers(call.params?.path?.season)
      }
      if (call.path.endsWith("/summary")) return api.summary()
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { GuildRaidModifiersCard } from "./guild-raid-modifiers-card"

type Encounter = {
  difficulty: "Legendary" | "Mythic"
  set: number
  encounterIndex: number
  encounterType: "Boss" | "SideBoss"
  unitSetId: string
  text: string | null
}

const encounter = (
  difficulty: Encounter["difficulty"],
  set: number,
  encounterIndex: number,
  text: string | null = null
): Encounter => ({
  difficulty,
  set,
  encounterIndex,
  encounterType: encounterIndex === 0 ? "Boss" : "SideBoss",
  unitSetId: `${difficulty}-${set}-${encounterIndex}`,
  text,
})

let season114: Encounter[]
let season113: Encounter[]

beforeEach(() => {
  season114 = [
    encounter("Legendary", 1, 0),
    encounter("Legendary", 1, 1),
    encounter("Legendary", 1, 2),
    encounter("Mythic", 0, 0),
  ]
  season113 = [
    encounter("Legendary", 1, 0, "+50% crit damage"),
    encounter("Legendary", 1, 1),
  ]
  api.modifiers.mockReset().mockImplementation(async (season: string) => ({
    season: season === "113" ? 113 : 114,
    encounters: season === "113" ? season113 : season114,
  }))
  api.save.mockReset().mockImplementation(
    async (
      season: string,
      body: {
        modifiers: {
          set: number
          difficulty: string
          encounterIndex: number
          text: string
        }[]
      }
    ) => {
      for (const change of body.modifiers) {
        const target = season114.find(
          (item) =>
            item.difficulty === change.difficulty &&
            item.set === change.set &&
            item.encounterIndex === change.encounterIndex
        )
        if (target) target.text = change.text.trim() || null
      }
      return {
        season: Number(season),
        encounters: season114.map((item) => ({ ...item })),
      }
    }
  )
  api.summary.mockReset().mockResolvedValue({
    season: 114,
    seasons: [
      { season: 114, final: false },
      { season: 113, final: true },
    ],
  })
})

const field = (unitSetId: string) =>
  screen.getByRole("textbox", { name: new RegExp(unitSetId) })

describe("GuildRaidModifiersCard", () => {
  it("lists the highest rarity first, each set as left prime, boss, right prime, with 60-character fields", async () => {
    render(<GuildRaidModifiersCard />)

    const groups = await screen.findAllByRole("heading", { level: 3 })
    expect(groups.map((group) => group.textContent)).toEqual([
      expect.stringMatching(/rarities.Mythic/),
      expect.stringMatching(/rarities.Legendary/),
    ])
    const legendary = within(groups[1]!.closest("section")!)
      .getAllByRole("textbox")
      .map((input) => input.getAttribute("id"))
    expect(legendary).toEqual([
      field("Legendary-1-1").id,
      field("Legendary-1-0").id,
      field("Legendary-1-2").id,
    ])
    expect(field("Legendary-1-0")).toHaveAttribute("maxLength", "60")
    expect(field("Legendary-1-0")).toHaveAttribute(
      "placeholder",
      "guild.raidModifiers.placeholder"
    )
  })

  it("saves a field's encounter alone on Enter", async () => {
    render(<GuildRaidModifiersCard />)

    await userEvent.type(
      await screen.findByRole("textbox", { name: /Legendary-1-0/ }),
      "+50% crit damage{Enter}"
    )

    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith("114", {
        modifiers: [
          {
            difficulty: "Legendary",
            set: 1,
            encounterIndex: 0,
            text: "+50% crit damage",
          },
        ],
      })
    )
  })

  it("saves when the field is left, and Escape puts the stored text back", async () => {
    season114[1]!.text = "Stored"
    render(<GuildRaidModifiersCard />)

    const left = await screen.findByRole("textbox", { name: /Legendary-1-1/ })
    await userEvent.clear(left)
    await userEvent.type(left, "Typed{Escape}")
    expect(left).toHaveValue("Stored")
    expect(api.save).not.toHaveBeenCalled()

    await userEvent.type(field("Legendary-1-2"), "Bleed")
    await userEvent.tab()
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1))
    expect(api.save.mock.calls[0]?.[1].modifiers[0]).toMatchObject({
      encounterIndex: 2,
      text: "Bleed",
    })
  })

  it("keeps what is typed while a save is out", async () => {
    let release: () => void = () => {}
    const saved = api.save.getMockImplementation()
    api.save.mockImplementationOnce(
      (...args: unknown[]) =>
        new Promise((resolve) => {
          release = () => resolve(saved?.(...args))
        })
    )
    render(<GuildRaidModifiersCard />)

    const boss = await screen.findByRole("textbox", { name: /Legendary-1-0/ })
    await userEvent.type(boss, "Bleed{Enter}")
    await userEvent.type(boss, " and burn")
    release()

    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(boss).toHaveValue("Bleed and burn"))
  })

  it("sends one save when Enter is followed by leaving the field", async () => {
    let release: () => void = () => {}
    const saved = api.save.getMockImplementation()
    api.save.mockImplementationOnce(
      (...args: unknown[]) =>
        new Promise((resolve) => {
          release = () => resolve(saved?.(...args))
        })
    )
    render(<GuildRaidModifiersCard />)

    const boss = await screen.findByRole("textbox", { name: /Legendary-1-0/ })
    await userEvent.type(boss, "Bleed{Enter}")
    await userEvent.tab()
    release()

    await waitFor(() => expect(boss).toHaveValue("Bleed"))
    expect(api.save).toHaveBeenCalledTimes(1)
  })

  it("keeps the typed text when a save fails", async () => {
    api.save.mockRejectedValue(new ApiError(500, "down"))
    render(<GuildRaidModifiersCard />)

    const boss = await screen.findByRole("textbox", { name: /Legendary-1-0/ })
    await userEvent.type(boss, "Typed{Enter}")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidModifiers.saveFailed"
    )
    expect(boss).toHaveValue("Typed")
  })

  it("copies an earlier season's texts at once when nothing would be replaced", async () => {
    render(<GuildRaidModifiersCard />)

    await userEvent.click(
      await screen.findByRole("button", { name: /guild\.raidModifiers\.copy/ })
    )
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /"season":113/ })
    )

    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith("114", {
        modifiers: [
          {
            difficulty: "Legendary",
            set: 1,
            encounterIndex: 0,
            text: "+50% crit damage",
          },
        ],
      })
    )
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    await waitFor(() =>
      expect(field("Legendary-1-0")).toHaveValue("+50% crit damage")
    )
    expect(field("Legendary-1-1")).toHaveValue("")
  })

  it("asks before replacing typed texts, and Cancel leaves the season unchanged", async () => {
    season114[0]!.text = "Already typed"
    render(<GuildRaidModifiersCard />)

    await userEvent.click(
      await screen.findByRole("button", { name: /guild\.raidModifiers\.copy/ })
    )
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /"season":113/ })
    )

    const dialog = await screen.findByTestId("guild-raid-modifiers-replace")
    expect(dialog).toHaveTextContent(
      'guild.raidModifiers.replace.title {"count":1}'
    )
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "guild.raidModifiers.replace.cancel",
      })
    )
    expect(api.save).not.toHaveBeenCalled()
    expect(field("Legendary-1-0")).toHaveValue("Already typed")
  })

  it("shows the shared empty state when the guild has no stored season", async () => {
    api.modifiers.mockRejectedValue(
      new ApiError(404, "none", { issueCode: "guildRaidSeasonNotFound" })
    )
    render(<GuildRaidModifiersCard />)

    expect(
      await screen.findByTestId("guild-raid-modifiers-empty")
    ).toHaveTextContent("guild.raidModifiers.noSeason")
  })

  it("shows a skeleton while loading, then a failure with Retry", async () => {
    let fail: (error: unknown) => void = () => {}
    api.modifiers.mockImplementationOnce(
      () => new Promise((_, reject) => (fail = reject))
    )
    render(<GuildRaidModifiersCard />)

    expect(
      screen.getByTestId("guild-raid-modifiers-loading")
    ).toBeInTheDocument()
    fail(new ApiError(500, "down"))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidModifiers.loadFailed"
    )
    await userEvent.click(screen.getByRole("button", { name: "guild.retry" }))
    expect(
      await screen.findByRole("textbox", { name: /Legendary-1-0/ })
    ).toBeInTheDocument()
  })
})
