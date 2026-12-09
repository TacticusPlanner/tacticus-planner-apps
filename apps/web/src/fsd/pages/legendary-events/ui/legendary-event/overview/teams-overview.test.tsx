import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import type {
  LegendaryEventPlan,
  LegendaryEventRosterUnit,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import type { TeamsViewModel } from "../teams/teams-section"
import { TeamsOverview } from "./teams-overview"

let i18n: I18n

const team = (
  id: string,
  overrides: Partial<LegendaryEventTeam> = {}
): LegendaryEventTeam => ({
  id,
  laneId: "alpha",
  name: id,
  sortOrder: 0,
  memberUnitIds: [
    "ultraCalgar",
    "ultraTigurius",
    "ultraTitus",
    "ultraApothecary",
    "ultraEliminatorSgt",
  ],
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
  ...overrides,
})

const manual = (expectedBattleClears: number) => [
  {
    run: 1 as const,
    expectedBattleClears,
    expectedBattleClearsSource: "manual" as const,
    recordedAt: "2026-12-01T00:00:00Z",
  },
]

const plan: LegendaryEventPlan = {
  eventId: utharEvent.id,
  revision: 1,
  catalogVersion: "1",
  notes: null,
  showPaidOptions: false,
  runs: [],
  annotations: [],
  teams: [
    team("a1", { runDepths: manual(6) }),
    team("a2", { sortOrder: 1 }),
    team("b1", { laneId: "beta", runDepths: manual(4) }),
  ],
}

const teams = (state: TeamsViewModel["state"]) =>
  ({
    eventId: utharEvent.id,
    state,
    run: 1,
    estimates: { kind: "hidden" },
    progressByLane: undefined,
  }) as unknown as TeamsViewModel

const potentials = {
  alpha: {
    kind: "ready",
    potential: {
      defeatAllDepth: 14,
      objectiveDepths: [14, 3, 9, 3, 12],
      pointsLeft: 0,
      lanePointsLeft: 0,
      fallsBehindBattle: null,
      uncoveredObjectiveIndexes: [],
    },
    cells: [],
  },
  beta: { kind: "loading" },
  gamma: { kind: "loading" },
} as LanePotentialsViewModel

const rosterUnit = (unitId: string): LegendaryEventRosterUnit =>
  ({
    unitId,
    rank: "Gold2",
    progressionIndex: "Legendary:RedFourStars",
    abilities: [
      { abilityId: "active", level: 35 },
      { abilityId: "passive", level: 28 },
    ],
  }) as unknown as LegendaryEventRosterUnit

function renderOverview(
  state: TeamsViewModel["state"],
  lanePotentials: LanePotentialsViewModel = potentials
) {
  const onOpenTeams = vi.fn()
  render(
    <TeamsOverview
      event={utharEvent}
      onOpenTeams={onOpenTeams}
      potentials={lanePotentials}
      teams={teams(state)}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
  return onOpenTeams
}

const row = (lane: string) =>
  screen
    .getAllByTestId("teams-overview-row")
    .find((r) => r.dataset.lane === lane) as HTMLElement

describe("TeamsOverview", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows each lane's teams, the battles left to clear and its strongest and weakest objectives", () => {
    renderOverview({
      kind: "ready",
      plan,
      units: legendaryEventCharacters,
      roster: undefined,
    })
    expect(screen.getAllByTestId("teams-overview-row")).toHaveLength(3)
    expect(
      within(row("alpha")).getByTestId("teams-overview-counts")
    ).toHaveTextContent("2 teams · 6 battles to clear")
    expect(
      within(row("alpha")).getByTestId("teams-overview-strongest")
    ).toHaveTextContent(/^Strongest objective.+ · up to battle 14$/)
    // The first of the two objectives the roster reaches least far.
    expect(
      within(row("alpha")).getByTestId("teams-overview-weakest")
    ).toHaveTextContent(/^Weakest objective.+ · up to battle 3$/)
    expect(
      within(row("beta")).queryByTestId("teams-overview-weakest")
    ).toBeNull()
    // Without a synced roster there is nothing to count per objective.
    expect(
      within(row("alpha")).queryByTestId("teams-overview-objectives")
    ).toBeNull()
    expect(
      within(row("beta")).getByTestId("teams-overview-counts")
    ).toHaveTextContent("1 team · 4 battles to clear")
    expect(
      within(row("beta")).queryByTestId("teams-overview-strongest")
    ).toBeNull()
    expect(
      within(row("gamma")).getByTestId("teams-overview-counts")
    ).toHaveTextContent("No teams yet")
  })

  it("says when a lane's teams have nothing left to clear", () => {
    renderOverview({
      kind: "ready",
      plan: { ...plan, teams: [team("a2")] },
      units: legendaryEventCharacters,
      roster: undefined,
    })
    expect(
      within(row("alpha")).getByTestId("teams-overview-counts")
    ).toHaveTextContent("1 team · nothing left to clear")
  })

  it("opens the lane's teams", () => {
    const onOpenTeams = renderOverview({
      kind: "ready",
      plan,
      units: legendaryEventCharacters,
      roster: undefined,
    })
    const open = within(row("gamma")).getByTestId("teams-overview-open")
    expect(open).toHaveAccessibleName("Open the Gamma teams")
    fireEvent.click(open)
    expect(onOpenTeams).toHaveBeenCalledWith("gamma")
  })

  it("shows one line when every objective reaches as far", () => {
    const even = {
      ...potentials,
      alpha: {
        ...potentials.alpha,
        potential: {
          ...(potentials.alpha as { potential: object }).potential,
          objectiveDepths: [9, 9, 9, 9, 9],
        },
      },
    } as LanePotentialsViewModel
    renderOverview(
      {
        kind: "ready",
        plan,
        units: legendaryEventCharacters,
        roster: undefined,
      },
      even
    )
    expect(
      within(row("alpha")).getByTestId("teams-overview-even")
    ).toHaveTextContent("Every objective up to battle 9")
    expect(
      within(row("alpha")).queryByTestId("teams-overview-strongest")
    ).toBeNull()
  })

  it("counts the roster per objective and lists the strongest in a popover", () => {
    const onOpenTeams = renderOverview({
      kind: "ready",
      plan,
      units: legendaryEventCharacters,
      roster: [rosterUnit("ultraCalgar"), rosterUnit("ultraTitus")],
    })
    const chips = within(row("alpha")).getAllByTestId(
      "teams-overview-objective"
    )
    expect(chips).toHaveLength(5)
    const owned = chips.find((chip) => chip.dataset.rank === "Gold2")
    if (!owned) throw new Error("expected an objective with owned units")
    fireEvent.click(owned)
    // The chip is its own button: it opens its popover, not the lane's teams.
    expect(onOpenTeams).not.toHaveBeenCalled()
    const popover = screen.getByTestId("teams-overview-objective-popover")
    expect(popover).toHaveTextContent(/average of your strongest \d: Gold II/)
    expect(
      within(popover).getAllByTestId("event-board-unit").length
    ).toBeGreaterThan(0)
  })

  it("is a skeleton while loading", () => {
    renderOverview({ kind: "loading" })
    expect(screen.getByTestId("teams-overview-loading")).toBeInTheDocument()
  })

  it("renders nothing while signed out", () => {
    renderOverview({ kind: "hidden" })
    expect(screen.queryByTestId("legendary-event-teams-overview")).toBeNull()
  })
})
