import type { ReactNode } from "react"
import { MemoryRouter } from "react-router"
import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import type {
  LegendaryEvent,
  LegendaryEventPlan,
  LegendaryEventRosterUnit,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import {
  teamLane,
  teamUnitList,
  teamUnits,
} from "@/test/fixtures/legendary-event-teams"
import { unitPowerContextFixture } from "@/test/fixtures/unit-power"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { cleanup, render, screen, waitFor, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import type { ClearEstimatesViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"

import { TeamEditorHost } from "./team-editor-host"
import { useTeamEditorLauncher } from "../../../model/legendary-event/teams/team-editor-launcher"
import { SelectedTeams } from "./selected-teams"
import type { TeamsViewModel } from "./teams-section"
import type { TeamsSectionState } from "../../../model/legendary-event/teams/teams.view-model"
import {
  compareCodeUnits,
  storedPreference,
  writePreference,
} from "@/shared/lib"
import { useLaneSuggestionStates } from "../../../model/legendary-event/teams/lane-suggestions"

const nameOfUnit = (unit: { id: string }) => unit.id

beforeEach(async () => {
  await seedGameCatalog({ characters: Object.values(teamUnits) })
})

let i18n: I18n

const team = (
  id: string,
  name: string,
  laneId: LegendaryEventTeam["laneId"],
  sortOrder: number
): LegendaryEventTeam => ({
  id,
  laneId,
  name,
  sortOrder,
  memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
})

const plan: LegendaryEventPlan = {
  eventId: "astarLysander",
  revision: 3,
  catalogVersion: "1",
  notes: null,
  showPaidOptions: false,
  runs: [],
  annotations: [],
  // Stored order: Flyers sorts after Melee on Alpha whatever the array order.
  teams: [
    team("flyers", "Flyers", "alpha", 1),
    team("melee", "Melee", "alpha", 0),
    team("beta-1", "Psykers", "beta", 0),
  ],
}

vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: vi.fn() }),
}))

// Gold1 / Epic:RedOneStar / slots 0–2 / 20 / 15: power 21,675 each (Calgar's game data).
const rosterUnit = (unitId: string) =>
  ({
    unitId,
    rank: "Gold1",
    progressionIndex: "Epic:RedOneStar",
    appliedUpgradeSlots: [0, 1, 2],
    abilities: [
      { abilityId: "active", level: 20 },
      { abilityId: "passive", level: 15 },
    ],
  }) as LegendaryEventRosterUnit
/** The real power context where the synthetic team units read Calgar's game data. */
function syntheticUnitPower() {
  const context = unitPowerContextFixture()
  const calgar = context.characters.get("ultraCalgar")!
  return {
    ...context,
    characters: new Map([
      ...context.characters,
      ...Object.values(teamUnits).map((unit) => [unit.id, calgar] as const),
    ]),
  }
}
const estimator = {
  team: () => null,
  unit: () => null,
  inputs: {
    battlePowers: [1000, 4000, 30000],
    roster: new Map(
      [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id, teamUnits.r.id].map(
        (unitId) => [unitId, rosterUnit(unitId)]
      )
    ),
    config: {
      powerRatio: 0.5,
      calibrated: true,
      hordeMultipliers: new Map(),
      unitPower: syntheticUnitPower(),
    },
  },
}
const readyEstimates: ClearEstimatesViewModel = {
  kind: "ready",
  byLane: { alpha: estimator, beta: estimator, gamma: estimator },
}

const lanes = {
  alpha: teamLane,
  beta: teamLane,
  gamma: teamLane,
} as unknown as Pick<LegendaryEvent, "alpha" | "beta" | "gamma">

/** The Teams section with the page's single editor beside it (design D4). */
function SectionWithEditor({
  teams,
  laneId,
  laneIds = [laneId],
}: {
  teams: TeamsViewModel
  laneId: "alpha" | "beta" | "gamma"
  laneIds?: readonly ("alpha" | "beta" | "gamma")[]
  isMobile: boolean
}) {
  const launcher = useTeamEditorLauncher()
  // The page works the default suggestions out once for every lane (feedback Dec 9).
  const suggestions = useLaneSuggestionStates(
    lanes as unknown as LegendaryEvent,
    laneIds,
    {
      eventId: teams.eventId,
      state: teams.state,
      run: teams.run,
      estimates: teams.estimates,
      progressByLane: teams.progressByLane,
      goalUnitIds: teams.goals.goalUnitIds,
    },
    nameOfUnit
  )
  return (
    <>
      <SelectedTeams
        editor={launcher}
        event={lanes as unknown as LegendaryEvent}
        laneIds={laneIds}
        suggestions={suggestions}
        teams={teams}
      />
      <TeamEditorHost
        event={lanes}
        launcher={launcher}
        onlyUnlocked={false}
        teams={teams}
      />
    </>
  )
}

// The Suggest teams dialog links to the 1-click plan.
function routerWrapper() {
  const I18nWrapper = i18nWrapper(i18n)
  return function RouterWrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter>
        <I18nWrapper>{children}</I18nWrapper>
      </MemoryRouter>
    )
  }
}

function renderSection(
  state: TeamsSectionState,
  {
    isMobile = false,
    laneId = "alpha",
    laneIds,
    estimates = { kind: "hidden" },
    lastRunClears,
    run = 1,
    unitPower = null,
  }: {
    run?: TeamsViewModel["run"]
    unitPower?: TeamsViewModel["unitPower"]
    isMobile?: boolean
    laneId?: "alpha" | "beta" | "gamma"
    laneIds?: readonly ("alpha" | "beta" | "gamma")[]
    estimates?: ClearEstimatesViewModel
    lastRunClears?: TeamsViewModel["lastRunClears"]
  } = {}
) {
  const actions = {
    createTeam: vi.fn().mockResolvedValue("saved"),
    updateTeam: vi.fn(),
    deleteTeam: vi.fn(),
    reorderLane: vi.fn().mockResolvedValue("saved"),
    setDepth: vi.fn(),
    restoreEstimate: vi.fn(),
    pending: false,
  }
  const teams: TeamsViewModel = {
    eventId: "astarLysander",
    state,
    run,
    actions,
    estimates,
    unitPower,
    progressByLane: undefined,
    lastRunClears,
    goals: {
      goalLines: () => [],
      goalUnitIds: new Set(),
      pickerPreview: () => ({
        enabled: false,
        available: false,
        roster: undefined,
        previewed: new Set(),
      }),
    },
  }
  const view = render(
    <SectionWithEditor
      isMobile={isMobile}
      laneId={laneId}
      laneIds={laneIds}
      teams={teams}
    />,
    { wrapper: routerWrapper() }
  )
  const rerender = (next: TeamsSectionState) =>
    view.rerender(
      <SectionWithEditor
        isMobile={isMobile}
        laneId={laneId}
        laneIds={laneIds}
        teams={{ ...teams, state: next }}
      />
    )
  return Object.assign(actions, { rerender })
}

const ready = (value = plan): TeamsSectionState => ({
  kind: "ready",
  plan: value,
  units: teamUnitList,
  roster: undefined,
})
const cardNames = () =>
  screen.getAllByTestId("team-card-name").map((name) => name.textContent)

describe("TeamsSection", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("lists the lane's teams once each in stored order, with Create team", () => {
    renderSection(ready())
    expect(cardNames()).toEqual(["Melee", "Flyers"])
    expect(screen.getByTestId("legendary-event-add-team")).toHaveTextContent(
      "Create team"
    )
  })

  it("shows the last-run line only on teams of the previous run on the same lane", () => {
    renderSection(ready(), {
      lastRunClears: new Map([
        ["melee", { laneId: "alpha" as const, clearedBattle: 3 }],
        // Same id recorded on another lane: no line on Alpha.
        ["flyers", { laneId: "beta" as const, clearedBattle: 5 }],
      ]),
    })
    const lines = screen
      .getAllByTestId("legendary-event-team-card")
      .map(
        (card) =>
          within(card).queryByTestId("team-card-last-run")?.textContent ?? null
      )
    expect(lines).toEqual(["Last run: cleared up to battle 3", null])
  })

  it("shows no last-run line while the run records load or failed", () => {
    renderSection(ready(), { lastRunClears: undefined })
    expect(screen.queryByTestId("team-card-last-run")).toBeNull()
  })

  it("asks which lane Create team is for when more than one lane is shown (feedback Dec 10)", async () => {
    const user = userEvent.setup()
    renderSection(ready(), { laneIds: ["alpha", "beta", "gamma"] })
    expect(
      screen
        .getAllByTestId("legendary-event-teams")
        .map((card) => card.dataset.lane)
    ).toEqual(["alpha", "beta", "gamma"])
    // One heading for every lane.
    expect(screen.getAllByTestId("legendary-event-add-team")).toHaveLength(1)
    await user.click(screen.getByTestId("legendary-event-add-team"))
    const items = await screen.findAllByTestId("legendary-event-add-team-lane")
    expect(items.map((item) => item.textContent)).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
    ])
    await user.click(items[1]!)
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("names the lane when it has no team", () => {
    renderSection(ready({ ...plan, teams: [] }))
    expect(screen.getByTestId("legendary-event-teams-empty")).toHaveTextContent(
      "No teams on Alpha yet."
    )
    // Create team in the heading, and in the empty lane's card.
    expect(screen.getByTestId("legendary-event-add-team")).toBeInTheDocument()
    expect(
      screen.getByTestId("legendary-event-add-team-empty")
    ).toBeInTheDocument()
  })

  it("disables Create team and says so when the lane holds 50 teams", () => {
    renderSection(
      ready({
        ...plan,
        teams: Array.from({ length: 50 }, (_, index) =>
          team(`t${index}`, `Team ${index}`, "alpha", index)
        ),
      })
    )
    expect(screen.getByTestId("legendary-event-add-team")).toBeDisabled()
    expect(screen.getByTestId("legendary-event-lane-full")).toHaveTextContent(
      "50"
    )
  })

  it("shows a skeleton while loading", () => {
    renderSection({ kind: "loading" })
    expect(
      screen.getByTestId("legendary-event-teams-loading")
    ).toBeInTheDocument()
    expect(screen.queryByTestId("legendary-event-add-team")).toBeNull()
  })

  it("shows an inline error with Retry", async () => {
    const retry = vi.fn()
    renderSection({ kind: "error", retry })
    expect(screen.getByTestId("legendary-event-teams-error")).toHaveTextContent(
      "Your teams could not be loaded."
    )
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it("renders nothing when signed out", () => {
    renderSection({ kind: "hidden" })
    expect(screen.queryByTestId("legendary-event-teams")).toBeNull()
  })

  it("has no manual reordering: no drag handles and no move items", async () => {
    renderSection(ready())
    expect(screen.queryByTestId("team-card-drag-handle")).toBeNull()
    const user = userEvent.setup()
    await user.click(screen.getAllByTestId("team-card-menu")[0]!)
    expect(await screen.findByTestId("team-card-edit")).toBeInTheDocument()
    expect(screen.queryByTestId("team-card-move-up")).toBeNull()
    expect(screen.queryByTestId("team-card-move-down")).toBeNull()
  })

  it("sorts the cards by Run order by default and remembers another sort", async () => {
    const TEAMS_SORT = storedPreference("legendaryEvents", "teamsSort")
    writePreference(TEAMS_SORT, undefined)
    renderSection(ready())
    const sort = screen.getByRole("combobox", { name: "Sort" })
    expect(sort).toHaveTextContent("Run order")
    // Without a token plan Run order keeps the stored order.
    expect(cardNames()).toEqual(["Melee", "Flyers"])
    const user = userEvent.setup()
    await user.click(sort)
    await user.click(await screen.findByRole("option", { name: "Most points" }))
    expect(screen.getByRole("combobox", { name: "Sort" })).toHaveTextContent(
      "Most points"
    )
    cleanup()
    renderSection(ready())
    expect(screen.getByRole("combobox", { name: "Sort" })).toHaveTextContent(
      "Most points"
    )
    writePreference(TEAMS_SORT, undefined)
  })

  it("keeps the order while a depth is edited, until the sort changes", async () => {
    const TEAMS_SORT = storedPreference("legendaryEvents", "teamsSort")
    writePreference(TEAMS_SORT, "depth")
    const depth = (expectedBattleClears: number) => [
      {
        run: 1 as const,
        expectedBattleClears,
        expectedBattleClearsSource: "manual" as const,
        recordedAt: "2026-10-01T00:00:00Z",
      },
    ]
    const melee = { ...team("melee", "Melee", "alpha", 0), runDepths: depth(5) }
    const flyers = team("flyers", "Flyers", "alpha", 1)
    const actions = renderSection(ready({ ...plan, teams: [melee, flyers] }))
    expect(cardNames()).toEqual(["Melee", "Flyers"])
    const user = userEvent.setup()
    const flyersCard = screen.getAllByTestId("legendary-event-team-card")[1]!
    await user.click(within(flyersCard).getByTestId("team-card-depth-headline"))
    await user.click(
      within(await screen.findByTestId("team-card-depth")).getByTestId(
        "number-stepper-increase"
      )
    )
    await waitFor(() => expect(actions.setDepth).toHaveBeenCalled())
    await user.click(screen.getByTestId("team-card-depth-done"))
    // The write lands: Flyers is now the deeper team, but the card stays where it was edited.
    actions.rerender(
      ready({ ...plan, teams: [melee, { ...flyers, runDepths: depth(9) }] })
    )
    expect(cardNames()).toEqual(["Melee", "Flyers"])
    await user.click(screen.getByRole("combobox", { name: "Sort" }))
    await user.click(await screen.findByRole("option", { name: "Run order" }))
    await user.click(screen.getByRole("combobox", { name: "Sort" }))
    await user.click(
      await screen.findByRole("option", { name: "Deepest battle" })
    )
    expect(cardNames()).toEqual(["Flyers", "Melee"])
    writePreference(TEAMS_SORT, undefined)
  })

  it("confirms before deleting a team", async () => {
    const actions = renderSection(ready())
    const user = userEvent.setup()
    await user.click(screen.getAllByTestId("team-card-menu")[0]!)
    await user.click(await screen.findByTestId("team-card-delete"))
    expect(actions.deleteTeam).not.toHaveBeenCalled()
    await user.click(screen.getByTestId("confirmation-dialog-confirm"))
    expect(actions.deleteTeam).toHaveBeenCalledWith(
      expect.objectContaining({ id: "melee" }),
      "Melee"
    )
  })

  it("opens the editor from Create team only", async () => {
    renderSection(ready())
    expect(screen.queryByTestId("team-editor")).toBeNull()
    await userEvent
      .setup()
      .click(screen.getByTestId("legendary-event-add-team"))
    expect(await screen.findByTestId("team-editor")).toBeInTheDocument()
  })

  it("returns focus to Create team after the editor closes", async () => {
    renderSection(ready())
    const user = userEvent.setup()
    const addTeam = screen.getByTestId("legendary-event-add-team")
    await user.click(addTeam)
    const editor = await screen.findByTestId("team-editor")
    await user.click(within(editor).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByTestId("team-editor")).toBeNull()
    await waitFor(() => expect(addTeam).toHaveFocus())
  })

  it("keeps the editor open after Save and add another and lists the new team behind it", async () => {
    const actions = renderSection(ready())
    const user = userEvent.setup()
    await user.click(screen.getByTestId("legendary-event-add-team"))
    const editor = await screen.findByTestId("team-editor")
    for (const unitId of [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id]) {
      const tile = within(editor)
        .getAllByTestId("team-picker-tile")
        .find((element) => element.dataset.unit === unitId)!
      await user.click(within(tile).getByTestId("team-picker-toggle"))
    }
    await user.click(within(editor).getByTestId("team-editor-save-another"))
    expect(actions.createTeam).toHaveBeenCalledWith(
      "alpha",
      expect.objectContaining({
        memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
      }),
      expect.anything(),
      undefined
    )
    actions.rerender(
      ready({
        ...plan,
        teams: [...plan.teams, team("new", "Melee · Min 5 hits", "alpha", 2)],
      })
    )
    expect(screen.getByTestId("team-editor")).toBeInTheDocument()
    expect(
      within(screen.getByTestId("team-editor"))
        .getAllByTestId("team-picker-tile")
        .filter((element) => element.dataset.selected === "true")
    ).toHaveLength(0)
    expect(cardNames()).toEqual(["Melee", "Flyers", "Melee · Min 5 hits"])
  })

  it("disables Suggest teams with the reason when estimates are unavailable", () => {
    renderSection(ready())
    const button = screen.getByTestId("legendary-event-suggest-teams")
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription("Needs clear estimates")
  })

  it("shows no suggestion count while estimates are unavailable", () => {
    renderSection(ready())
    expect(
      screen.queryByTestId("legendary-event-suggest-teams-count")
    ).toBeNull()
  })

  it("shows on Suggest teams how many proposals the dialog lists", async () => {
    const user = userEvent.setup()
    renderSection(ready(), { laneId: "gamma", estimates: readyEstimates })
    const header = screen.getByTestId("legendary-event-suggest-teams")
    const count = Number(
      within(header).getByTestId("legendary-event-suggest-teams-count")
        .textContent
    )
    expect(count).toBeGreaterThan(0)
    expect(header).toHaveAccessibleName(
      `Suggest teams (${count} suggestion${count === 1 ? "" : "s"})`
    )
    // The empty lane offers one action, Create team; Suggest teams stays in the header (audit E9).
    expect(
      within(screen.getByTestId("legendary-event-teams-empty")).getByTestId(
        "legendary-event-add-team-empty"
      )
    ).toHaveTextContent("Create team")
    expect(
      screen.queryByTestId("legendary-event-suggest-teams-empty")
    ).toBeNull()

    await user.click(header)
    await screen.findAllByTestId("team-suggestion")
    const showMore = screen.queryByTestId("team-suggestions-show-more")
    if (showMore) await user.click(showMore)
    expect(screen.getAllByTestId("team-suggestion")).toHaveLength(count)
  })

  it("opens a suggestion in the editor as a new team, and returns to the suggestions on cancel", async () => {
    const user = userEvent.setup()
    const actions = renderSection(ready(), {
      laneId: "gamma",
      estimates: readyEstimates,
    })
    await user.click(screen.getByTestId("legendary-event-suggest-teams"))
    const proposals = await screen.findAllByTestId("team-suggestion")
    expect(proposals.length).toBeGreaterThan(0)
    const members = within(proposals[0]!)
      .getAllByTestId("team-suggestion-member")
      .map((element) => element.dataset.unit ?? "")

    await user.click(within(proposals[0]!).getByTestId("team-suggestion-use"))
    const editor = await screen.findByTestId("team-editor")
    expect(
      within(editor)
        .getAllByTestId("team-picker-tile")
        .filter((element) => element.dataset.selected === "true")
        .map((element) => element.dataset.unit ?? "")
        .toSorted(compareCodeUnits)
    ).toEqual(members.toSorted(compareCodeUnits))
    // The picker's chips start from the proposal's objective subset (one or two objectives).
    const pressed = within(editor)
      .getAllByTestId("team-picker-objective-chip")
      .filter((chip) => chip.getAttribute("aria-checked") === "true")
    expect(pressed.length).toBeGreaterThanOrEqual(1)
    expect(pressed.length).toBeLessThanOrEqual(2)
    expect(screen.queryByTestId("team-suggestions")).toBeNull()

    await user.click(within(editor).getByRole("button", { name: "Cancel" }))
    expect(await screen.findByTestId("team-suggestions")).toBeInTheDocument()
    expect(actions.createTeam).not.toHaveBeenCalled()

    await user.click(
      within(screen.getAllByTestId("team-suggestion")[0]!).getByTestId(
        "team-suggestion-use"
      )
    )
    await user.click(await screen.findByTestId("team-editor-save"))
    expect(actions.createTeam).toHaveBeenCalledWith(
      "gamma",
      expect.objectContaining({ memberUnitIds: members }),
      expect.anything(),
      { source: "suggestion", suggestionRank: 1 }
    )
  })

  it("keeps an incomplete team listed and lets Edit complete it, restoring its depth", async () => {
    const user = userEvent.setup()
    // Two members with a stored depth of 5 for run 2 (Uthar's imported team, synthetic units).
    const short: LegendaryEventTeam = {
      ...team("short", "Short", "alpha", 1),
      memberUnitIds: [teamUnits.a.id, teamUnits.b.id],
      runDepths: [
        {
          run: 2,
          expectedBattleClears: 5,
          expectedBattleClearsSource: "manual",
          recordedAt: "2026-10-01T00:00:00Z",
        },
      ],
    }
    const withShort = { ...plan, teams: [plan.teams[1]!, short] }
    const actions = renderSection(ready(withShort), { run: 2 })
    expect(cardNames()).toEqual(["Melee", "Short"])
    const shortCard = () =>
      screen.getAllByTestId("legendary-event-team-card")[1]!
    expect(
      within(shortCard()).getByTestId("team-card-incomplete")
    ).toHaveTextContent("Needs at least 3 characters")
    expect(
      within(shortCard()).queryByTestId("team-card-depth-headline")
    ).toBeNull()

    await user.click(within(shortCard()).getByTestId("team-card-menu"))
    await user.click(await screen.findByTestId("team-card-edit"))
    const editor = await screen.findByTestId("team-editor")
    expect(
      within(editor)
        .getAllByTestId("team-picker-tile")
        .filter((element) => element.dataset.selected === "true")
        .map((element) => element.dataset.unit ?? "")
        .toSorted(compareCodeUnits)
    ).toEqual([teamUnits.a.id, teamUnits.b.id].toSorted(compareCodeUnits))
    expect(within(editor).getByTestId("team-editor-save")).toBeDisabled()

    const tile = within(editor)
      .getAllByTestId("team-picker-tile")
      .find((element) => element.dataset.unit === teamUnits.c.id)!
    await user.click(within(tile).getByTestId("team-picker-toggle"))
    expect(within(editor).getByTestId("team-editor-save")).toBeEnabled()
    actions.updateTeam.mockResolvedValue("saved")
    await user.click(within(editor).getByTestId("team-editor-save"))
    expect(actions.updateTeam).toHaveBeenCalledWith(
      short,
      expect.objectContaining({
        memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
        expectedBattleClears: 5,
      }),
      expect.anything()
    )

    actions.rerender(
      ready({
        ...withShort,
        teams: [
          plan.teams[1]!,
          {
            ...short,
            memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
          },
        ],
      })
    )
    expect(within(shortCard()).queryByTestId("team-card-incomplete")).toBeNull()
    expect(
      within(shortCard()).getByTestId("team-card-depth-headline")
    ).toHaveTextContent("1–5")
  })

  describe("teams stored under their lane id", () => {
    const imported: LegendaryEventTeam = {
      ...team("imported", "alpha", "alpha", 0),
      objectiveIndexes: [0, 1],
    }
    const bare: LegendaryEventTeam = {
      ...team("bare", "Alpha", "alpha", 1),
      objectiveIndexes: [],
    }
    const importedPlan = { ...plan, teams: [imported, bare] }

    it("shows them by their covered objectives or Team N, and sends no write", () => {
      const actions = renderSection(ready(importedPlan))
      expect(cardNames()).toEqual([
        "Alpha · Melee · Min 5 hits",
        "Alpha · Team 2",
      ])
      for (const action of [
        actions.createTeam,
        actions.updateTeam,
        actions.deleteTeam,
        actions.reorderLane,
        actions.setDepth,
        actions.restoreEstimate,
      ]) {
        expect(action).not.toHaveBeenCalled()
      }
    })

    it("prefills the readable name in the editor and saves it when the field is untouched", async () => {
      const user = userEvent.setup()
      const actions = renderSection(ready(importedPlan))
      await user.click(screen.getAllByTestId("team-card-menu")[0]!)
      await user.click(await screen.findByTestId("team-card-edit"))
      const editor = await screen.findByTestId("team-editor")
      expect(within(editor).getByTestId("team-editor-name")).toHaveValue(
        "Alpha · Melee · Min 5 hits"
      )
      actions.updateTeam.mockResolvedValue("saved")
      await user.click(within(editor).getByTestId("team-editor-save"))
      expect(actions.updateTeam).toHaveBeenCalledWith(
        imported,
        expect.objectContaining({ name: "Alpha · Melee · Min 5 hits" }),
        expect.anything()
      )
    })

    it("names the readable name when confirming a delete", async () => {
      const user = userEvent.setup()
      const actions = renderSection(ready(importedPlan))
      await user.click(screen.getAllByTestId("team-card-menu")[1]!)
      await user.click(await screen.findByTestId("team-card-delete"))
      expect(screen.getByTestId("confirmation-dialog")).toHaveTextContent(
        "Alpha · Team 2"
      )
      await user.click(screen.getByTestId("confirmation-dialog-confirm"))
      expect(actions.deleteTeam).toHaveBeenCalledWith(bare, "Alpha · Team 2")
    })
  })
})
