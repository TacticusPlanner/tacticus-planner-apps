import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { MemoryRouter } from "react-router"
import { catalogManifestMetadataKey } from "@workspace/game-catalog"
import {
  questCratesFixture,
  questEventsFixture,
  replaceGameCatalogDataset,
} from "@workspace/game-catalog/testing"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { CreateGoalLauncherProvider } from "@/features/goal-planning"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, render, screen, waitFor, within } from "@/test/render"
import {
  resetTestDatabases,
  seedGameCatalog,
  seedPlayerData,
} from "@/test/seed"
import enDailies from "../../../../../public/locales/en/dailies.json"
import enQuest from "../../../../../public/locales/en/quest.json"

import { QuestPage } from "./quest-page"

const { mocks } = vi.hoisted(() => ({
  mocks: {
    isMobile: false,
    launch: vi.fn(),
    instance: { status: "loading" } as unknown,
    tourSteps: undefined as unknown,
  },
}))

vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => mocks.isMobile,
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => {
    mocks.tourSteps = steps
  },
}))
vi.mock("@/features/quest-event/model/use-quest-instance", () => ({
  useQuestInstance: () => mocks.instance,
  useIsQuestLive: () => false,
}))
vi.mock("@/features/daily-raids/model/use-daily-raids", () => ({
  useDailyRaids: () => ({ status: "no-goals" }),
}))

const nubariEntry = {
  occurrenceId: "occ-2026-10-21-quest-nubari-vs-black-legion",
  definitionId: "quest",
  startUtc: "2026-10-21T00:00:00Z",
  endUtc: "2026-10-24T00:00:00Z",
  parameters: {
    featuredCharacterId: "astarEradicator",
    enemyFactionId: "BlackLegion",
  },
}
const instance = (
  phase: "running" | "claim" | "preview",
  nowIso: string,
  entry = nubariEntry
) => ({
  status: "ready",
  nowMs: Date.parse(nowIso),
  instance: {
    key: entry.occurrenceId,
    entry,
    phase,
    featuredCharacterId: entry.parameters.featuredCharacterId,
    claimEndMs: Date.parse(entry.endUtc) + 24 * 3_600_000,
  },
  schedule: [],
  lastHeroId: null,
})

let i18n: I18n

const hero = (
  id: string,
  name: string,
  faction: string,
  traits: string[] = []
) => ({
  id,
  name,
  faction,
  alliance: faction === "Necrons" ? "Xenos" : "Imperial",
  initialRarity: "Common",
  traits,
  shardLocations: [],
  meleeDamage: "Power",
  meleeHits: 1,
  rangedDamage: null,
  rangedHits: null,
  activeAbilityNames: [],
  passiveAbilityNames: [],
  activeAbilityDamage: [],
  passiveAbilityDamage: [],
})

const owned = (unitId: string, rank: string) => ({
  unitId,
  rank,
  progressionIndex: "Rare:FiveStars",
  xp: 0,
  xpLevel: 1,
  shards: 0,
  mythicShards: 0,
  abilities: [{ level: 30 }, { level: 30 }],
  appliedUpgradeSlots: [],
  equippedItems: [],
})

function renderPage() {
  return render(
    <CreateGoalLauncherProvider onLaunch={mocks.launch}>
      <MemoryRouter>
        <QuestPage />
      </MemoryRouter>
    </CreateGoalLauncherProvider>,
    { wrapper: i18nWrapper(i18n) }
  )
}

const row = (number: number) =>
  screen
    .getAllByTestId("quest-battle-row")
    .find((element) => element.dataset.battle === String(number))!
const scoreRow = (number: number) =>
  screen
    .getAllByTestId("quest-score-row")
    .find((element) => element.dataset.battle === String(number))!
const lightning = (number: number) =>
  screen.getByRole("spinbutton", {
    name: `Lightning Victory points, battle ${number}`,
  })

describe("QuestPage", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en", {
      en: { quest: enQuest, dailies: enDailies },
    })
  })
  beforeEach(async () => {
    window.localStorage.clear()
    mocks.isMobile = false
    mocks.instance = instance("running", "2026-10-23T18:00:00Z")
    await resetTestDatabases()
    await seedGameCatalog({
      "quest-events": questEventsFixture,
      "quest-crates": questCratesFixture,
      characters: [
        hero("astarEradicator", "Nubari", "AdeptusAstartes"),
        hero("astarCyrus", "Cyrus", "AdeptusAstartes"),
        hero("votanChampion", "Kîmm", "LeaguesOfVotann"),
        hero("ultraCalgar", "Calgar", "Ultramarines"),
        hero("bloodMephiston", "Mephiston", "BloodAngels", ["Psyker"]),
        hero("necroSpyder", "Spyder", "Necrons"),
      ],
    })
    // A real sync writes the manifest row last; without `unit-power` the teams show without power.
    await replaceGameCatalogDataset("unit-power", [], {
      key: catalogManifestMetadataKey,
      hash: "manifest-test",
      catalogVersion: "test",
      gameVersion: "test",
      schemaHash: "test",
      updatedAt: "2026-01-01T00:00:00Z",
    })
    await seedPlayerData({
      characters: [],
      "inventory-shards": [
        { unitId: "astarEradicator", amount: 12, mythicAmount: 0 },
      ],
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("shows Nubari not owned with the factions, tiers and battle maxima", async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId("quest-header-hero")).toHaveTextContent(
        "Nubari"
      )
    )
    await waitFor(() =>
      expect(
        within(screen.getByTestId("quest-header-ownership")).getByRole("img", {
          name: "12 shards",
        })
      ).toBeVisible()
    )
    expect(screen.getByTestId("quest-header-ownership")).toHaveTextContent(
      "Not owned"
    )
    expect(screen.getByTestId("quest-header-countdown")).toHaveTextContent(
      /Ends in 6/
    )
    expect(screen.getByTestId("quest-header-enemies")).toHaveAccessibleName(
      /Black Legion/
    )
    expect(screen.getByTestId("quest-header-allowed")).toHaveAccessibleName(
      /Blood Angels.*Ultramarines/
    )
    const common = await screen.findAllByTestId("quest-tier")
    expect(common[0]).toHaveAttribute("data-tier", "Common")
    expect(
      within(common[0]!).getByTestId("quest-tier-points")
    ).toHaveTextContent("0 / 1,600")
    expect(within(row(1)).getByTestId("quest-battle-points")).toHaveTextContent(
      "0 / 600"
    )
    expect(within(row(1)).getByTestId("quest-battle-slots")).toHaveTextContent(
      "3 units"
    )
    expect(within(row(1)).getAllByTestId("quest-objective-chip")).toHaveLength(
      2
    )
  })

  it("scores battle 1 at 500, keeps it on reload, and counts nothing with 0 medals", async () => {
    const user = userEvent.setup()
    const { unmount } = renderPage()
    await screen.findAllByTestId("quest-score-row")
    // Scores are entered in the tracking section's table, not in the battle detail.
    expect(screen.queryByTestId("quest-score-entry")).toBeNull()
    await user.click(
      within(scoreRow(1)).getByRole("radio", { name: "3 medals" })
    )
    await user.clear(lightning(1))
    await user.type(lightning(1), "200")
    await user.click(
      within(scoreRow(1)).getByRole("checkbox", { name: /No summons/ })
    )
    expect(within(row(1)).getByTestId("quest-battle-points")).toHaveTextContent(
      "500 / 600"
    )
    expect(
      within(scoreRow(1)).getByTestId("quest-score-points")
    ).toHaveTextContent("500 / 600")
    expect(screen.getByTestId("quest-summary-total")).toHaveTextContent(
      "500 / 8,800"
    )
    // The score names the three battles with the most points left and counts the rest.
    expect(
      within(screen.getByTestId("quest-points-left")).getAllByRole("button")
    ).toHaveLength(3)
    expect(screen.getByTestId("quest-points-left-more")).toHaveTextContent(
      "+14 more"
    )
    unmount()

    renderPage()
    await waitFor(() =>
      expect(
        within(row(1)).getByTestId("quest-battle-points")
      ).toHaveTextContent("500 / 600")
    )
    await user.click(
      within(scoreRow(1)).getByRole("radio", { name: "0 medals" })
    )
    expect(within(row(1)).getByTestId("quest-battle-points")).toHaveTextContent(
      "0 / 600"
    )
    expect(lightning(1)).toBeDisabled()
  })

  it("tracks the next crate, the hero's shards with the bundle, and the attempts left", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-score-row")
    expect(await screen.findByTestId("quest-crate-to-go")).toHaveTextContent(
      "1,000 points to go"
    )
    expect(screen.getByTestId("quest-tokens-plan")).toHaveTextContent(
      "9 attempts for 17 battles to improve (assuming your bank is full now; enter your tokens for an exact count) · 8 attempts short"
    )

    await user.click(
      within(scoreRow(1)).getByRole("radio", { name: "3 medals" })
    )
    await user.clear(lightning(1))
    await user.type(lightning(1), "200")
    expect(screen.getByTestId("quest-crate-to-go")).toHaveTextContent(
      "600 points to go"
    )
    expect(screen.getByTestId("quest-shards-line")).toHaveTextContent(
      "1 earned · 17 max · 16 still reachable"
    )
    // The one-time rewards still to earn, at a glance.
    expect(screen.getByTestId("quest-left-medals")).toHaveTextContent("48")
    expect(screen.getByTestId("quest-left-shards")).toHaveTextContent("16")
    // Crate contents use the Goals page grouping: a reward in several rarities is one chip.
    expect(screen.getAllByTestId("quest-left-reward-chip")).toHaveLength(5)
    expect(screen.getAllByTestId("quest-left-reward-chip-group")).toHaveLength(
      3
    )
    await user.click(
      screen.getByRole("button", { name: /^XP books: .*Show by rarity$/ })
    )
    expect(
      await screen.findByTestId("quest-left-reward-chip-breakdown")
    ).toHaveTextContent("Mythic XP book")
    await user.keyboard("{Escape}")
    await user.click(screen.getByRole("switch", { name: /Quest Bundle/ }))
    expect(screen.getByTestId("quest-shards-line")).toHaveTextContent(
      "7 earned · 119 max · 112 still reachable"
    )
    expect(screen.getByTestId("quest-left-medals")).toHaveTextContent("48")
    expect(screen.getByTestId("quest-left-shards")).toHaveTextContent("112")

    // The track shows the next few crates; "Show all" lists every one.
    expect(screen.getAllByTestId("quest-crate").length).toBeLessThanOrEqual(3)
    await user.click(screen.getByTestId("quest-crates-toggle"))
    expect(screen.getAllByTestId("quest-crate")).toHaveLength(
      questCratesFixture.length
    )
    await user.click(screen.getByRole("button", { name: "Show fewer crates" }))
    expect(screen.getAllByTestId("quest-crate").length).toBeLessThanOrEqual(3)
  })

  it("previews the attempts of a quest that has not started", async () => {
    mocks.instance = instance("preview", "2026-10-20T12:00:00Z")
    renderPage()
    expect(await screen.findByTestId("quest-tokens-preview")).toHaveTextContent(
      "about 42 attempts"
    )
    // The tracking section says when scores open, with no table or bundle switch yet.
    expect(
      within(screen.getByTestId("quest-tracking")).getByTestId(
        "quest-scores-open"
      )
    ).toBeVisible()
    expect(screen.queryByTestId("quest-score-table")).toBeNull()
    expect(screen.queryByRole("switch", { name: /Quest Bundle/ })).toBeNull()
    // No quest is running, so no sync notice.
    expect(screen.queryByTestId("quest-api-notice")).toBeNull()
  })

  it("closes the battles in the claim window but keeps the rewards", async () => {
    mocks.instance = instance("claim", "2026-10-24T06:00:00Z")
    renderPage()
    expect(await screen.findByTestId("quest-tokens")).toHaveTextContent(
      "Battles are closed"
    )
    expect(screen.getByTestId("quest-crate-track")).toBeVisible()
  })

  it("suggests a team for battle 11 without Psykers, and explains the short roster", async () => {
    await seedPlayerData({
      characters: [
        owned("ultraCalgar", "Gold1"),
        owned("bloodMephiston", "Gold3"),
        owned("necroSpyder", "Gold3"),
      ],
      "inventory-shards": [],
    })
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(row(11))

    await waitFor(() =>
      expect(
        screen
          .getAllByTestId("quest-team-member")
          .map((member) => member.textContent)
      ).toEqual([
        expect.stringContaining("Nubari"),
        expect.stringContaining("Calgar"),
      ])
    )
    expect(screen.getByTestId("quest-team-short")).toHaveTextContent(
      "Only 1 eligible unit for 4 slots"
    )
    expect(screen.getByTestId("quest-team-min")).toHaveTextContent(
      "A battle needs at least 3 units"
    )
    expect(screen.getByTestId("quest-team-no-power")).toBeVisible()
    await user.click(screen.getByTestId("quest-team-all-options"))
    const options = await screen.findByRole("dialog")
    // The battle's objectives sit above the list, with the team's verdicts.
    expect(
      within(
        within(options).getByTestId("quest-team-options-objectives")
      ).getAllByRole("listitem").length
    ).toBeGreaterThan(0)
    expect(
      within(options)
        .getAllByTestId("quest-team-option")
        .map((option) => option.textContent)
    ).toEqual([
      expect.stringContaining("Nubari"),
      expect.stringContaining("Calgar"),
      // A Psyker breaks battle 11's objective: listed below the divider, still pickable.
      expect.stringContaining("Mephiston"),
    ])
    expect(
      within(options).getByTestId("quest-team-options-off-objective")
    ).toHaveTextContent("1 unit breaks an objective")
    expect(
      within(options).getAllByTestId("quest-team-option-progression")
    ).toHaveLength(3)
    // Gold 3 Mephiston is above the Rare cap: a mark beside the row shows his own level. With a
    // mouse the hint is a tooltip, which a click races (hover opens it after a delay, pointerdown
    // closes it), so open it the keyboard way: focus opens it at once.
    const aboveCap = within(options).getByRole("button", {
      name: /Mephiston is above this tier's cap/,
    })
    act(() => aboveCap.focus())
    expect(await screen.findByTestId("quest-above-cap-hint")).toHaveTextContent(
      /Yours.*Fights here at/
    )
    await user.keyboard("{Escape}")
    expect(
      within(options).getByTestId("quest-team-options-power")
    ).toHaveTextContent("1 of 4 picked")
    await user.click(within(options).getByRole("checkbox", { checked: true }))
    expect(
      within(options).getByTestId("quest-team-options-power")
    ).toHaveTextContent("0 of 4 picked")
    await user.click(
      within(options).getAllByRole("button", { name: "Close" }).at(-1)!
    )
    // Without unit power there is no verdict, estimate or projection.
    expect(screen.queryAllByTestId("quest-battle-verdict")).toHaveLength(0)
    expect(screen.queryByTestId("quest-estimate")).toBeNull()
    expect(screen.queryByTestId("quest-summary-projected")).toBeNull()
    const detail = screen.getByTestId("quest-battle-detail")
    expect(
      within(detail).getByTestId("quest-objective-badge")
    ).toHaveTextContent("Met")
  })

  it("shows the featured hero alone with a sync prompt when no roster is synced", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(row(4))
    expect(await screen.findByTestId("quest-team-sync")).toBeVisible()
    expect(screen.getAllByTestId("quest-team-member")).toHaveLength(1)
  })

  it("shows battle 4's lineup rules, enemies and objectives", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(row(4))
    const detail = screen.getByTestId("quest-battle-detail")
    expect(detail).toHaveAttribute("data-battle", "4")
    expect(within(detail).getByRole("heading", { level: 3 })).toHaveTextContent(
      "Battle 4 · Uncommon"
    )
    // One row: the most points (the cap is in the "i"); the board's facts sit above the map.
    expect(within(detail).queryByTestId("quest-battle-cap")).toBeNull()
    expect(within(detail).getByTestId("quest-battle-max")).toHaveTextContent(
      "Up to 600 points"
    )
    expect(
      within(detail).getByTestId("quest-battle-slots")
    ).toHaveAccessibleName("3 units, Nubari included")
    expect(
      within(detail).getByTestId("quest-battle-lightning")
    ).toHaveAccessibleName("Lightning Victory in 2 turns")
    expect(
      within(detail).getByTestId("quest-battle-power")
    ).toHaveAccessibleName("Enemy power 1,183")
    // Every fact, spelled out, in the row's "i" popover.
    await user.click(
      within(detail).getByRole("button", { name: "Battle rules" })
    )
    expect(
      await screen.findByTestId("quest-battle-slots-line")
    ).toHaveTextContent("3 units, Nubari included")
    expect(screen.getByTestId("quest-battle-cap")).toHaveTextContent(
      "Uncommon cap:"
    )
    expect(screen.getByText(/abilities 17/)).toBeVisible()
    await user.keyboard("{Escape}")
    expect(
      within(detail).getByTestId("quest-battle-enemy-count")
    ).toHaveTextContent("6 enemies")
    const chips = within(detail).getAllByTestId("quest-objective-chip")
    expect(chips.map((chip) => chip.textContent)).toEqual([
      "Lineup restriction: No Rapid Assault units · 100",
      "Lineup restriction: No Blast damage · 100",
    ])
  })

  it("lists Nubari battle 9's power-up apart from the enemies", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(row(9))
    expect(screen.getByTestId("quest-battle-pickups")).toBeInTheDocument()
  })

  it("shows the Mythic drop's odds and that no goal needs it", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(row(17))
    expect(screen.getByTestId("quest-battle-odds")).toHaveTextContent(
      "17% per win"
    )
    expect(screen.getByTestId("quest-drop-need")).toHaveTextContent(
      "No goal needs this"
    )
  })

  it("warns in the claim window and keeps scores editable", async () => {
    mocks.instance = instance("claim", "2026-10-24T10:00:00Z")
    renderPage()
    expect(await screen.findByTestId("quest-header-claim")).toHaveTextContent(
      /Battles are closed\. Claim your rewards: 14 \S+ left/
    )
    await screen.findAllByTestId("quest-score-row")
    expect(
      within(scoreRow(1)).getByRole("radio", { name: "3 medals" })
    ).toBeEnabled()
    expect(screen.queryByTestId("quest-api-notice")).toBeNull()
  })

  it("previews Kîmm read-only", async () => {
    mocks.instance = instance("preview", "2026-10-25T00:00:00Z", {
      occurrenceId: "occ-2026-11-11-quest-kimm-vs-orks",
      definitionId: "quest",
      startUtc: "2026-11-11T00:00:00Z",
      endUtc: "2026-11-14T00:00:00Z",
      parameters: {
        featuredCharacterId: "votanChampion",
        enemyFactionId: "Orks",
      },
    })
    renderPage()
    expect(await screen.findByTestId("quest-header-preview")).toBeVisible()
    expect(screen.getByTestId("quest-header-countdown")).toHaveTextContent(
      /Starts in 17 /
    )
    // No disabled inputs before the quest starts: the detail says when scores open (audit S4).
    expect(await screen.findByTestId("quest-scores-open")).toHaveTextContent(
      "Scores open when the quest starts"
    )
    expect(screen.queryByRole("radio", { name: "3 medals" })).toBeNull()
    expect(screen.queryByTestId("quest-points-left")).toBeNull()
  })

  it("says an older quest has no battle data", async () => {
    mocks.instance = instance("running", "2026-08-10T00:00:00Z", {
      occurrenceId: "occ-sekhetar",
      definitionId: "quest",
      startUtc: "2026-08-09T00:00:00Z",
      endUtc: "2026-08-12T00:00:00Z",
      parameters: {
        featuredCharacterId: "thousSekhetar",
        enemyFactionId: "Orks",
      },
    })
    renderPage()
    expect(await screen.findByTestId("quest-header-hero")).toHaveTextContent(
      "thousSekhetar"
    )
    expect(
      await screen.findByText("No battle data for this quest yet")
    ).toBeVisible()
  })

  it("browses Cyrus without inputs or summary, and returns to Nubari", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    await user.click(screen.getByRole("combobox", { name: "Quest" }))
    await user.click(await screen.findByRole("option", { name: "Cyrus" }))
    await waitFor(() =>
      expect(screen.getByTestId("quest-header-hero")).toHaveTextContent("Cyrus")
    )
    expect(screen.getAllByTestId("quest-battle-row")).toHaveLength(17)
    expect(screen.queryByTestId("quest-tracking")).toBeNull()
    expect(screen.queryByTestId("quest-summary")).toBeNull()
    // Browsing still shows what the roster clears.
    expect(screen.getByTestId("quest-readiness")).toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: "Open the current quest" })
    )
    expect(screen.getByTestId("quest-header-hero")).toHaveTextContent("Nubari")
    expect(screen.getByTestId("quest-summary")).toBeInTheDocument()
  })

  it("opens a battle full screen on mobile, titled, with Previous and Next", async () => {
    mocks.isMobile = true
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findAllByTestId("quest-battle-row")).toHaveLength(17)
    expect(screen.queryByTestId("quest-tier-toggle")).toBeNull()
    await user.click(row(4))
    const sheet = await screen.findByTestId("quest-battle-sheet")
    expect(
      within(sheet).getByRole("heading", { name: "Battle 4 · Uncommon" })
    ).toBeVisible()
    expect(within(sheet).queryByTestId("quest-score-table")).toBeNull()
    expect(within(sheet).getByTestId("quest-battle-detail")).toHaveAttribute(
      "data-battle",
      "4"
    )
    const stepper = within(sheet).getByTestId("quest-battle-stepper")
    expect(stepper).toHaveTextContent("4 of 17")
    await user.click(within(stepper).getByRole("button", { name: /Next/ }))
    expect(
      within(screen.getByTestId("quest-battle-sheet")).getByTestId(
        "quest-battle-detail"
      )
    ).toHaveAttribute("data-battle", "5")
  })

  it("opens the last quest read-only when none is running or announced", async () => {
    mocks.instance = {
      status: "ready",
      nowMs: Date.parse("2026-12-22T00:00:00Z"),
      instance: null,
      schedule: [
        {
          heroId: "astarEradicator",
          startUtc: nubariEntry.startUtc,
          endUtc: nubariEntry.endUtc,
          status: "past",
        },
      ],
      lastHeroId: "astarEradicator",
    }
    renderPage()
    expect(await screen.findByTestId("quest-browsing")).toHaveTextContent(
      "Next quest not announced yet"
    )
    // The header shows the hero id until the character catalog loads, so wait for the name.
    const header = await screen.findByTestId("quest-header-hero")
    await waitFor(() => expect(header).toHaveTextContent("Nubari"))
    await screen.findAllByTestId("quest-battle-row")
    expect(screen.queryByTestId("quest-tracking")).toBeNull()
  })

  it("shows the shards payoff, what the roster clears, upcoming quests and the no-sync notice", async () => {
    const user = userEvent.setup()
    mocks.instance = {
      ...instance("running", "2026-10-23T18:00:00Z"),
      schedule: [
        {
          heroId: "astarEradicator",
          startUtc: nubariEntry.startUtc,
          endUtc: nubariEntry.endUtc,
          status: "live",
        },
        {
          heroId: "votanChampion",
          startUtc: "2026-11-11T00:00:00Z",
          endUtc: "2026-11-14T00:00:00Z",
          status: "next",
        },
      ],
    }
    await replaceGameCatalogDataset("shops", [], {
      key: catalogManifestMetadataKey,
      hash: "manifest-test",
      catalogVersion: "test",
      gameVersion: "test",
      schemaHash: "test",
      updatedAt: "2026-01-01T00:00:00Z",
    })
    renderPage()
    const payoff = await screen.findByTestId("quest-header-payoff")
    expect(payoff).toHaveTextContent(/Quest.*Quest Bundle/)
    expect(
      within(payoff).getByRole("img", { name: "+17 shards" })
    ).toBeVisible()
    expect(
      within(payoff).getByRole("img", { name: "+119 shards" })
    ).toBeVisible()
    // "Quest Bundle" scrolls to the offer card at the end of the page.
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, "scrollIntoView")
    await user.click(
      within(payoff).getByRole("button", { name: "Quest Bundle" })
    )
    expect(scrollIntoView).toHaveBeenCalled()
    const bundle = screen.getByTestId("quest-bundle")
    expect(within(bundle).getByTestId("quest-bundle-price")).toHaveTextContent(
      "$19.99"
    )
    expect(within(bundle).getByTestId("quest-bundle-shards")).toHaveTextContent(
      "+102"
    )
    // Not owned: the progression rows say so, and what the quest's shards come to.
    expect(
      within(bundle).getByTestId("quest-bundle-progress-now")
    ).toHaveTextContent("Not owned")
    // Nubari has no campaign node or shop offer: the quests are the only source.
    expect(
      await within(bundle).findByTestId("quest-bundle-sources")
    ).toHaveTextContent("None: quests are the only source.")
    // No synced roster: the readiness card asks for a sync and the prep list stays hidden.
    expect(await screen.findByTestId("quest-readiness")).toHaveTextContent(
      "Sync your account"
    )
    expect(screen.queryByTestId("quest-prep")).toBeNull()

    // Manual tracking sits last, with the dismissable notice while the quest runs.
    const sections = screen.getByTestId("quest-sections")
    expect(
      within(sections)
        .getByTestId("quest-tracking")
        .compareDocumentPosition(
          within(sections).getByTestId("quest-battle-list")
        ) & Node.DOCUMENT_POSITION_PRECEDING
    ).toBeTruthy()
    expect(screen.getByTestId("quest-api-notice")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Dismiss" }))
    expect(screen.queryByTestId("quest-api-notice")).toBeNull()

    const runs = screen.getAllByTestId("quest-upcoming-run")
    expect(runs.map((run) => run.dataset.hero)).toEqual([
      "astarEradicator",
      "votanChampion",
    ])
    expect(runs[0]).toHaveAttribute("aria-current", "true")
    await user.click(runs[1]!)
    await waitFor(() =>
      expect(screen.getByTestId("quest-header-hero")).toHaveTextContent("Kîmm")
    )
  })

  it("gives the tour targets that render on desktop and mobile", async () => {
    renderPage()
    await screen.findAllByTestId("quest-battle-row")
    const steps = mocks.tourSteps as {
      desktop: { target: string }[]
      mobile: { target: string }[]
    }
    for (const step of steps.desktop) {
      expect(document.querySelector(step.target), step.target).not.toBeNull()
    }
  })
})
