import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  buildLanePointsModel,
  buildSyncedLaneProgress,
} from "@/entities/legendary-event"
import type {
  ClearEstimate,
  LegendaryEventRosterUnit,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import {
  teamLane,
  teamUnitList,
  teamUnits,
} from "@/test/fixtures/legendary-event-teams"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, fireEvent, render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import { TeamCard } from "./team-card"
import { buildTeamCardViewModel } from "../../../model/legendary-event/teams/teams.view-model"

beforeEach(async () => {
  await seedGameCatalog({ characters: Object.values(teamUnits) })
})

let i18n: I18n

const team = (
  overrides: Partial<LegendaryEventTeam> = {}
): LegendaryEventTeam => ({
  id: "t1",
  laneId: "alpha",
  name: "Melee",
  sortOrder: 0,
  memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
  reserveUnitId: teamUnits.r.id,
  objectiveIndexes: [0, 1],
  runDepths: [
    {
      run: 1,
      expectedBattleClears: 7,
      expectedBattleClearsSource: "manual",
      recordedAt: "2026-10-01T00:00:00Z",
    },
  ],
  ...overrides,
})

const actions = () => ({
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onDepthChange: vi.fn(),
  onUseEstimate: vi.fn(),
})

const NO_ESTIMATE = expect.objectContaining({
  estimate: null,
  fromEstimate: false,
})

/** The worked Uthar Alpha team's estimate (spec: 6, 21% above, 32% short). */
const estimateOf = (overrides: Partial<ClearEstimate> = {}): ClearEstimate => {
  const depth = overrides.depth ?? 6
  return {
    depth,
    sureDepth: depth,
    stretchDepth: depth,
    battleCount: 18,
    power: 100_000,
    balanceFactor: 1,
    marginAbovePct: 21,
    shortfallToNextPct: 32,
    calibrated: true,
    ...overrides,
  }
}

const ownedRoster = (unitIds: readonly string[]): LegendaryEventRosterUnit[] =>
  unitIds.map((unitId) => ({
    unitId: unitId as LegendaryEventRosterUnit["unitId"],
    rank: "Gold1",
    progressionIndex: "Epic:RedOneStar",
  }))

function renderEstimatedCard(
  value: LegendaryEventTeam,
  estimate: ClearEstimate,
  {
    run = 1,
    roster = ownedRoster(value.memberUnitIds),
  }: { run?: 1 | 2; roster?: LegendaryEventRosterUnit[] } = {}
) {
  const cardActions = actions()
  const card = buildTeamCardViewModel(
    value,
    teamLane,
    teamUnitList,
    roster,
    run,
    () => estimate
  )
  const view = render(
    <ul>
      <TeamCard actions={cardActions} card={card} lane={teamLane} />
    </ul>,
    { wrapper: i18nWrapper(i18n) }
  )
  return { cardActions, card, view }
}

/** Opens the depth editor from the card's range pill. */
const openDepth = () =>
  fireEvent.click(screen.getByTestId("team-card-depth-headline"))
const depthField = () => screen.getByTestId("team-card-depth")
const stepperInput = () =>
  within(depthField()).getByTestId("number-stepper-input")
const summary = () => screen.getByTestId("team-card-depth-summary")
/** The depth bar's segments by band, in battle order (an open segment has none). */
const barBands = () =>
  [
    ...screen
      .getByTestId("team-card-depth-bar")
      .querySelectorAll("[data-band]"),
  ].map((segment) => segment.getAttribute("data-band"))

function renderCard(
  value: LegendaryEventTeam,
  run: 1 | 2 = 1,
  cardActions = actions(),
  lastRunClearedBattle?: number
) {
  const card = buildTeamCardViewModel(
    value,
    teamLane,
    teamUnitList,
    undefined,
    run
  )
  render(
    <ul>
      <TeamCard
        actions={cardActions}
        card={card}
        lane={teamLane}
        lastRunClearedBattle={lastRunClearedBattle}
      />
    </ul>,
    { wrapper: i18nWrapper(i18n) }
  )
  return cardActions
}

describe("buildTeamCardViewModel", () => {
  it("counts the points left over its depth without progress: 7 × (100 + 100 + 30 + 20 + 25) = 1,925", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      1
    )
    expect(card.pointsLeft).toBe(1925)
    expect(card.memberCount).toBe(3)
    expect(card.expectedBattleClears).toBe(7)
  })

  it("lets the manual depth win over the estimate", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      ownedRoster(team().memberUnitIds),
      1,
      () => estimateOf()
    )
    expect(card.estimate?.depth).toBe(6)
    expect(card.displayedDepth).toBe(7)
    expect(card.lockedMemberCount).toBe(0)
  })

  it("shows the estimate when the run has no manual depth", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      ownedRoster(team().memberUnitIds),
      2,
      () => estimateOf()
    )
    expect(card.expectedBattleClears).toBeNull()
    expect(card.displayedDepth).toBe(6)
  })

  it("has no estimate when estimates are unavailable (no estimator)", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      ownedRoster(team().memberUnitIds),
      2
    )
    expect(card.estimate).toBeNull()
    expect(card.displayedDepth).toBeNull()
  })

  it("counts the members the roster does not hold, not the reserve", () => {
    const value = team()
    const card = buildTeamCardViewModel(
      value,
      teamLane,
      teamUnitList,
      ownedRoster(value.memberUnitIds.slice(2)),
      1,
      () => estimateOf()
    )
    expect(card.lockedMemberCount).toBe(2)
  })

  it("keeps a stored objective the members no longer derive, muted and out of the points", () => {
    // A and B do not both satisfy No Resilient (2).
    const card = buildTeamCardViewModel(
      team({ objectiveIndexes: [0, 2] }),
      teamLane,
      teamUnitList,
      undefined,
      1
    )
    expect(card.coverage).toEqual([
      { index: 0, derived: true, points: 20, clearedThrough: false },
      { index: 2, derived: false, points: 15, clearedThrough: false },
    ])
    // 7 × (100 + 100 + 30 + 20)
    expect(card.pointsLeft).toBe(1750)
  })

  it("marks an objective cleared through the depth and leaves it out of the points left", () => {
    const model = buildLanePointsModel(teamLane)
    // Melee (id 1) and defeat-all (id 0) cleared at full scores in battles 1–7.
    const progress = buildSyncedLaneProgress(model, {
      encounters: Array.from({ length: 7 }, () => ({
        objectivesCleared: [0, 1],
        highScore: 100,
        encounterPoints: 100,
      })),
    })
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      1,
      undefined,
      null,
      undefined,
      progress,
      model
    )
    expect(card.coverage.map((entry) => entry.clearedThrough)).toEqual([
      true,
      false,
    ])
    // Min 5 Hits alone: 7 × 25
    expect(card.pointsLeft).toBe(175)
  })

  it("has no points left without a displayed depth", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      ownedRoster(team().memberUnitIds),
      2
    )
    expect(card.pointsLeft).toBeNull()
  })

  it("shows only the current run's depth", () => {
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      2
    )
    expect(card.expectedBattleClears).toBeNull()
  })
})

describe("TeamCard", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows a partial team's count, portraits in order, the reserve, chips and points", () => {
    renderCard(team())

    expect(screen.getByTestId("team-card-name")).toHaveTextContent("Melee")
    expect(screen.getByTestId("team-card-count")).toHaveTextContent("3/5")
    expect(screen.getByTestId("legendary-event-team-card")).not.toHaveClass(
      "border-destructive"
    )
    const members = screen.getAllByTestId("team-card-member")
    expect(members.map((member) => member.dataset.unit)).toEqual([
      teamUnits.a.id,
      teamUnits.b.id,
      teamUnits.c.id,
      teamUnits.r.id,
    ])
    expect(members[3]).toHaveAttribute("data-reserve", "true")
    expect(screen.getAllByTestId("team-card-objective")).toHaveLength(2)
    expect(summary()).toHaveTextContent("to 7, set by you · 1,925 pts left")
  })

  it("draws each owned member as the Event board does, with rank, stars and ability levels", () => {
    renderEstimatedCard(team(), estimateOf(), {
      roster: [
        {
          ...ownedRoster([teamUnits.a.id])[0]!,
          abilities: [
            { abilityId: "active", level: 35 },
            { abilityId: "passive", level: 28 },
          ],
        } as LegendaryEventRosterUnit,
      ],
    })
    const [owned, locked] = screen
      .getAllByTestId("team-card-member")
      .map((member) => within(member).getByTestId("event-board-unit"))
    expect(owned).toHaveAttribute("data-rank", "Gold1")
    expect(owned).toHaveAttribute("data-owned", "true")
    expect(
      within(owned!).queryByTestId("event-board-unit-stars")
    ).not.toBeInTheDocument()
    expect(owned!.getAttribute("aria-label")).toContain(
      "Active ability level 35, passive ability level 28"
    )
    expect(locked).toHaveAttribute("data-owned", "false")
  })

  it("marks a covered objective already cleared through the depth", () => {
    const model = buildLanePointsModel(teamLane)
    const progress = buildSyncedLaneProgress(model, {
      encounters: Array.from({ length: 7 }, () => ({
        objectivesCleared: [0, 1],
        highScore: 100,
        encounterPoints: 100,
      })),
    })
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      1,
      undefined,
      null,
      undefined,
      progress,
      model
    )
    render(
      <ul>
        <TeamCard actions={actions()} card={card} lane={teamLane} />
      </ul>,
      { wrapper: i18nWrapper(i18n) }
    )
    const [melee, minHits] = screen.getAllByTestId("team-card-objective")
    expect(melee).toHaveAttribute("data-cleared", "true")
    expect(
      within(melee!).getByText("Already cleared through battle 7")
    ).toHaveClass("sr-only")
    expect(minHits).not.toHaveAttribute("data-cleared")
    expect(summary()).toHaveTextContent("175 pts left")
  })

  it("starts the range pill and the bar after the battles the team has already cleared (feedback Dec 10)", () => {
    const model = buildLanePointsModel(teamLane)
    // Both covered objectives (and defeat-all) cleared in battles 1–3.
    const progress = buildSyncedLaneProgress(model, {
      encounters: Array.from({ length: 3 }, () => ({
        objectivesCleared: [0, 1, 2],
        highScore: 100,
        encounterPoints: 100,
      })),
    })
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      1,
      undefined,
      null,
      undefined,
      progress,
      model
    )
    expect(card.clearedBattles).toBe(3)
    render(
      <ul>
        <TeamCard actions={actions()} card={card} lane={teamLane} />
      </ul>,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByTestId("team-card-depth-headline")).toHaveTextContent(
      "4–7"
    )
    expect(summary()).toHaveTextContent(/^1–3 cleared · to 7, set by you/)
    const bands = barBands()
    expect(bands.slice(0, 4)).toEqual(["cleared", "cleared", "cleared", "sure"])
    openDepth()
    expect(
      within(screen.getByTestId("team-card-depth-breakdown")).getByText("1–3")
    ).toHaveAttribute("data-row", "cleared")
  })

  it("skips battles cleared after a missed one in the pill, bar and summary (REQ-300)", () => {
    const model = buildLanePointsModel(teamLane)
    const both = {
      objectivesCleared: [0, 1, 2],
      highScore: 100,
      encounterPoints: 100,
    }
    // Both covered objectives cleared in battles 1–3 and 5–6; battle 4 has only defeat-all.
    const progress = buildSyncedLaneProgress(model, {
      encounters: [
        both,
        both,
        both,
        { objectivesCleared: [0], highScore: 100, encounterPoints: 100 },
        both,
        both,
      ],
    })
    const card = buildTeamCardViewModel(
      team(),
      teamLane,
      teamUnitList,
      undefined,
      1,
      undefined,
      null,
      undefined,
      progress,
      model
    )
    expect(card.clearedBattles).toBe(3)
    expect(card.clearedAfterGap).toEqual([5, 6])
    render(
      <ul>
        <TeamCard actions={actions()} card={card} lane={teamLane} />
      </ul>,
      { wrapper: i18nWrapper(i18n) }
    )
    const pill = screen.getByTestId("team-card-depth-headline")
    expect(pill).toHaveTextContent("4, 7")
    expect(pill).toHaveAccessibleName(/Battles 4, 7 to play$/)
    expect(summary()).toHaveTextContent(/^1–3, 5–6 cleared · to 7, set by you/)
    const bands = barBands()
    expect(bands.slice(0, 7)).toEqual([
      "cleared",
      "cleared",
      "cleared",
      "sure",
      "cleared",
      "cleared",
      "sure",
    ])
    openDepth()
    expect(
      within(screen.getByTestId("team-card-depth-breakdown")).getByText(
        "1–3, 5–6"
      )
    ).toHaveAttribute("data-row", "cleared")
  })

  it("says the team cannot clear battle 1 at depth 0", () => {
    renderEstimatedCard(team(), estimateOf({ depth: 0 }), { run: 2 })
    expect(summary()).toHaveTextContent("can't clear battle 1 yet")
    expect(screen.getByTestId("team-card-depth-headline")).toHaveTextContent(
      "Can't clear"
    )
  })

  it("spells out the estimate's bands under the bar and stripes the close and stretch battles", () => {
    renderEstimatedCard(
      team(),
      estimateOf({ depth: 6, sureDepth: 5, stretchDepth: 7 }),
      { run: 2 }
    )
    expect(summary()).toHaveTextContent(
      /^safe to 5 · 6 likely · up to 7 at best · [\d,]+ pts left$/
    )
    // Each clause leads with the swatch of its bar band (feedback Dec 10, option C).
    expect(
      [...summary().querySelectorAll("[data-swatch]")].map((swatch) =>
        swatch.getAttribute("data-swatch")
      )
    ).toEqual(["sure", "likely", "stretch"])
    const segments = [
      ...screen
        .getByTestId("team-card-depth-bar")
        .querySelectorAll("[data-band]"),
    ]
    expect(
      segments.map((segment) => segment.getAttribute("data-band"))
    ).toEqual(["sure", "sure", "sure", "sure", "sure", "likely", "stretch"])
    expect((segments[5] as HTMLElement).style.backgroundImage).toContain(
      "repeating-linear-gradient"
    )
    expect((segments[6] as HTMLElement).style.backgroundImage).toContain(
      "repeating-linear-gradient"
    )
  })

  it("says one depth when the bands match it", () => {
    renderEstimatedCard(team(), estimateOf(), { run: 2 })
    expect(summary()).toHaveTextContent(/^clears to 6 · /)
  })

  it("shows a plain dash for an incomplete team", () => {
    renderCard(team({ memberUnitIds: [teamUnits.a.id, teamUnits.b.id] }))
    expect(screen.queryByTestId("team-card-depth-summary")).toBeNull()
    expect(screen.queryByTestId("team-card-depth-headline")).toBeNull()
  })

  it("says when the team has no depth", () => {
    renderCard(team(), 2)
    expect(summary()).toHaveTextContent("no depth set")
    expect(screen.getByTestId("team-card-depth-headline")).toHaveTextContent(
      "No depth"
    )
  })

  it("hides the count badge for a full team", () => {
    renderCard(
      team({
        memberUnitIds: ["a", "b", "c", "d", "e"].map(
          (key) => teamUnits[key as "a"].id
        ),
      })
    )
    expect(screen.queryByTestId("team-card-count")).toBeNull()
  })

  it("shows the stored depth of the current run", () => {
    renderCard(team(), 1)
    openDepth()
    expect(stepperInput()).toHaveValue(7)
    expect(screen.getByTestId("team-card-depth-source")).toHaveTextContent(
      "Set by you"
    )
  })

  it("prompts Set depth for a run without a depth and steps from 1", () => {
    vi.useFakeTimers()
    try {
      const cardActions = renderCard(team(), 2)
      openDepth()
      fireEvent.click(
        within(screen.getByTestId("team-card-depth")).getByTestId(
          "number-stepper-increase"
        )
      )
      act(() => {
        vi.advanceTimersByTime(400)
      })
      expect(cardActions.onDepthChange).toHaveBeenCalledWith(1, NO_ESTIMATE)
    } finally {
      vi.useRealTimers()
    }
  })

  it("sends a run of stepper clicks as one depth change with the final value", () => {
    vi.useFakeTimers()
    try {
      const cardActions = renderCard(team(), 1)
      openDepth()
      const stepper = screen.getByTestId("team-card-depth")
      const increase = within(stepper).getByTestId("number-stepper-increase")
      fireEvent.click(increase)
      fireEvent.click(increase)
      fireEvent.click(increase)
      expect(within(stepper).getByTestId("number-stepper-input")).toHaveValue(
        10
      )
      act(() => {
        vi.advanceTimersByTime(399)
      })
      expect(cardActions.onDepthChange).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(cardActions.onDepthChange).toHaveBeenCalledTimes(1)
      expect(cardActions.onDepthChange).toHaveBeenCalledWith(10, NO_ESTIMATE)
    } finally {
      vi.useRealTimers()
    }
  })

  it("shows the estimate marked estimated with its margin when the run has no manual depth", () => {
    const { cardActions } = renderEstimatedCard(team(), estimateOf(), {
      run: 2,
    })
    openDepth()
    expect(stepperInput()).toHaveValue(6)
    expect(screen.getByTestId("team-card-depth-source")).toHaveTextContent(
      "Estimated"
    )
    const breakdown = screen.getByTestId("team-card-depth-breakdown")
    expect(breakdown).toHaveTextContent("Clears safely1–6")
    expect(breakdown).toHaveTextContent("Battle 732% short")
    expect(screen.queryByTestId("team-card-depth-use-estimate")).toBeNull()
    expect(
      within(depthField()).queryByTestId("number-stepper-clear")
    ).toBeNull()
    expect(cardActions.onDepthChange).not.toHaveBeenCalled()
  })

  it("starts + from the estimate and saves a manual depth with the estimate logged", () => {
    vi.useFakeTimers()
    try {
      const { cardActions } = renderEstimatedCard(team(), estimateOf(), {
        run: 2,
      })
      openDepth()
      fireEvent.click(
        within(depthField()).getByTestId("number-stepper-increase")
      )
      expect(stepperInput()).toHaveValue(7)
      expect(screen.getByTestId("team-card-depth-source")).toHaveTextContent(
        "Set by you"
      )
      act(() => {
        vi.advanceTimersByTime(400)
      })
      expect(cardActions.onDepthChange).toHaveBeenCalledWith(
        7,
        expect.objectContaining({
          estimate: 6,
          fromEstimate: true,
          sureDepth: 6,
          stretchDepth: 6,
          effectivePower: 100_000,
          unitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
          objectiveIndexes: [0, 1],
          source: "card",
        })
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it("shows the hint and Use estimate beside a manual depth, and restores the estimate", () => {
    vi.useFakeTimers()
    try {
      const manualNine = team({
        runDepths: [
          {
            run: 1,
            expectedBattleClears: 9,
            expectedBattleClearsSource: "manual",
            recordedAt: "2026-10-01T00:00:00Z",
          },
        ],
      })
      const { cardActions } = renderEstimatedCard(manualNine, estimateOf())
      openDepth()
      expect(stepperInput()).toHaveValue(9)
      expect(
        screen.getByTestId("team-card-depth-use-estimate")
      ).toHaveTextContent("Use estimate (6)")
      fireEvent.click(screen.getByTestId("team-card-depth-use-estimate"))
      expect(stepperInput()).toHaveValue(6)
      expect(screen.getByTestId("team-card-depth-source")).toHaveTextContent(
        "Estimated"
      )
      act(() => {
        vi.advanceTimersByTime(400)
      })
      expect(cardActions.onUseEstimate).toHaveBeenCalledWith(6)
      expect(cardActions.onDepthChange).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it("keeps the manual depth when a roster change moves the estimate", () => {
    const { cardActions } = renderEstimatedCard(
      team(),
      estimateOf({ depth: 8 })
    )
    openDepth()
    expect(stepperInput()).toHaveValue(7)
    expect(
      screen.getByTestId("team-card-depth-use-estimate")
    ).toHaveTextContent("Use estimate (8)")
    expect(cardActions.onDepthChange).not.toHaveBeenCalled()
    expect(cardActions.onUseEstimate).not.toHaveBeenCalled()
  })

  it("says an uncalibrated estimate is a rough guide", () => {
    renderEstimatedCard(team(), estimateOf({ calibrated: false }), { run: 2 })
    openDepth()
    expect(depthField()).toHaveTextContent("Rough guide")
  })

  it("reads Not enough for battle 1 yet for an estimate of 0", () => {
    renderEstimatedCard(
      team(),
      estimateOf({ depth: 0, marginAbovePct: null, shortfallToNextPct: 21 }),
      { run: 2 }
    )
    openDepth()
    expect(stepperInput()).toHaveValue(null)
    expect(screen.getByTestId("team-card-depth-breakdown")).toHaveTextContent(
      "Battle 121% short"
    )
  })

  it("notes the locked members not counted", () => {
    const value = team()
    renderEstimatedCard(value, estimateOf(), {
      run: 2,
      roster: ownedRoster(value.memberUnitIds.slice(1)),
    })
    openDepth()
    expect(depthField()).toHaveTextContent("1 locked member not counted")
  })

  it("leaves out a stored objective the members don't meet (feedback Dec 9)", () => {
    renderCard(team({ objectiveIndexes: [0, 2] }))
    // Objective 2 (No Resilient) is stored, but Beth is Resilient: the members don't meet it.
    expect(screen.getAllByTestId("team-card-objective")).toHaveLength(1)
  })

  it("shows only the objectives the team covers in the strip (feedback Dec 10)", () => {
    renderCard(team({ objectiveIndexes: [0] }))
    const strip = screen.getByRole("list", { name: "Objectives" })
    expect(within(strip).getAllByRole("listitem")).toHaveLength(1)
    expect(within(strip).getAllByTestId("team-card-objective")).toHaveLength(1)
  })

  it("names each battle and what the bar says about it on hover (feedback Dec 10)", async () => {
    renderCard(team())
    const segments = screen.getAllByTestId("team-card-depth-segment")
    expect(segments).toHaveLength(teamLane.battleIds.length)
    fireEvent.pointerMove(segments[0]!, { pointerType: "mouse" })
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Battle 1 · /)
  })

  it("opens the depth editor from the range pill, not from the card's menu (feedback Dec 10)", async () => {
    const user = userEvent.setup()
    renderCard(team())
    const pill = screen.getByTestId("team-card-depth-headline")
    expect(pill).toHaveTextContent("1–7")
    expect(pill).toHaveAccessibleName(
      "Edit clear depth of Melee: Battles 1–7 to play"
    )
    expect(
      screen.getByRole("img", { name: /^to 7, set by you/ })
    ).toBeInTheDocument()
    expect(screen.queryByTestId("team-card-depth")).toBeNull()
    await user.click(screen.getByRole("button", { name: /^Actions for / }))
    expect(
      screen.queryByRole("menuitem", { name: /clear depth/i })
    ).not.toBeInTheDocument()
    await user.keyboard("{Escape}")
    await user.click(pill)
    // On desktop it opens in place in the card, not as a dialog (feedback Dec 10).
    const panel = await screen.findByRole("region", {
      name: "Melee: clear depth",
    })
    expect(panel).toHaveFocus()
    expect(pill).toHaveAttribute("aria-expanded", "true")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("legendary-event-team-card").children[1]).toBe(
      panel
    )
    await user.click(screen.getByTestId("team-card-depth-done"))
    expect(screen.queryByTestId("team-card-depth")).toBeNull()
    // The pill toggles it too.
    await user.click(pill)
    await user.click(pill)
    expect(screen.queryByTestId("team-card-depth")).toBeNull()
  })

  it("reads a depth past the lane's last battle as the whole lane", () => {
    const card = {
      ...buildTeamCardViewModel(team(), teamLane, teamUnitList, undefined, 1),
      displayedDepth: 30,
    }
    render(
      <ul>
        <TeamCard actions={actions()} card={card} lane={teamLane} />
      </ul>,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByTestId("team-card-depth-headline")).toHaveAccessibleName(
      `Edit clear depth of Melee: Battles 1–${teamLane.battleIds.length} to play`
    )
  })

  it("lays the members out five across as unit cards (the reserve a sixth)", () => {
    renderCard(team({ reserveUnitId: null }))
    const members = screen.getByTestId("team-card-members")
    expect(members.className).toContain("grid-cols-[repeat(5,minmax(0,8rem))]")
    for (const chip of within(members).getAllByTestId("event-board-unit"))
      expect(chip).toHaveAttribute("data-layout", "card")
  })

  it("keeps the reserve in the sixth column on a partial team", () => {
    // Three members and the reserve: the reserve sits under other teams' reserves, not 4th.
    renderCard(team())
    const reserve = screen
      .getAllByTestId("team-card-member")
      .find((member) => member.dataset.reserve === "true")
    expect(reserve).toHaveClass("col-start-6")
  })

  describe("last run line (spec: legendary-event-teams)", () => {
    it("reads what the same team cleared last run under the summary, which keeps this run's depth", () => {
      renderCard(team(), 1, actions(), 3)
      const line = screen.getByTestId("team-card-last-run")
      expect(line).toHaveTextContent("Last run: cleared up to battle 3")
      expect(screen.getByTestId("team-card-depth-headline")).toHaveTextContent(
        "1–7"
      )
      expect(screen.queryByTestId("team-card-details")).not.toBeInTheDocument()
    })

    it("says no battle was cleared rather than battle 0", () => {
      renderCard(team(), 1, actions(), 0)
      expect(screen.getByTestId("team-card-last-run")).toHaveTextContent(
        "Last run: no battle cleared"
      )
    })

    it("shows no line for a team created since the previous run", () => {
      renderCard(team(), 1, actions(), undefined)
      expect(screen.queryByTestId("team-card-last-run")).toBeNull()
    })
  })

  describe("incomplete team (spec: a stored team below three characters is incomplete)", () => {
    // Uthar Alpha's imported team: Incisus and a Blood Angels Intercessor, depth 5 for run 2.
    const uthar = team({
      id: "uthar-short",
      name: "Max 2 Hits · Melee",
      memberUnitIds: ["ultraApothecary", "bloodIntercessor"],
      reserveUnitId: null,
      objectiveIndexes: [2, 3],
      runDepths: [
        {
          run: 2,
          expectedBattleClears: 5,
          expectedBattleClearsSource: "manual",
          recordedAt: "2026-10-01T00:00:00Z",
        },
      ],
    })
    const renderUthar = (value: LegendaryEventTeam) => {
      const cardActions = actions()
      const card = buildTeamCardViewModel(
        value,
        utharEvent.alpha,
        legendaryEventCharacters,
        undefined,
        2,
        () => estimateOf()
      )
      render(
        <ul>
          <TeamCard actions={cardActions} card={card} lane={utharEvent.alpha} />
        </ul>,
        { wrapper: i18nWrapper(i18n) }
      )
      return { card, cardActions }
    }

    it("shows both portraits, 2/5 and the warning, with no depth stepper", () => {
      const { card } = renderUthar(uthar)
      expect(card.incomplete).toBe(true)
      expect(card.estimate).toBeNull()
      expect(card.displayedDepth).toBeNull()
      // The stored depth is kept for when the team is completed.
      expect(card.expectedBattleClears).toBe(5)
      expect(
        screen
          .getAllByTestId("team-card-member")
          .map((member) => member.dataset.unit)
      ).toEqual(["ultraApothecary", "bloodIntercessor"])
      expect(screen.getByTestId("team-card-count")).toHaveTextContent("2/5")
      expect(screen.getByTestId("team-card-incomplete")).toHaveTextContent(
        "Needs at least 3 characters"
      )
      expect(screen.queryByTestId("team-card-depth")).toBeNull()
      expect(screen.queryByTestId("team-card-depth-headline")).toBeNull()
    })

    it("keeps Edit and Delete", async () => {
      const { cardActions } = renderUthar(uthar)
      const user = userEvent.setup()
      await user.click(screen.getByTestId("team-card-menu"))
      expect(await screen.findByTestId("team-card-delete")).toBeInTheDocument()
      await user.click(screen.getByTestId("team-card-edit"))
      expect(cardActions.onEdit).toHaveBeenCalledTimes(1)
    })

    it("shows the stored run 2 depth again once a third member is saved", () => {
      const { card } = renderUthar({
        ...uthar,
        memberUnitIds: [...uthar.memberUnitIds, "ultraCalgar"],
      })
      expect(card.incomplete).toBe(false)
      expect(screen.queryByTestId("team-card-incomplete")).toBeNull()
      expect(screen.getByTestId("team-card-depth-headline")).toHaveTextContent(
        "1–5"
      )
    })
  })
})
