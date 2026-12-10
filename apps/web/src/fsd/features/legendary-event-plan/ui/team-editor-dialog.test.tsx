import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  buildLanePointsModel,
  buildSyncedLaneProgress,
} from "@/entities/legendary-event"
import type {
  ClearEstimate,
  LaneProgressView,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import {
  teamLane,
  teamUnitList,
  teamUnits,
} from "@/test/fixtures/legendary-event-teams"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, fireEvent, render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"

import type { TeamDraft } from "../model/plan-patches"
import type { DepthEstimateContext } from "../model/depth-estimate-context"
import type { PlanMutationOutcome } from "../model/use-legendary-event-plan"
import { TeamEditorDialog } from "./team-editor-dialog"
import { compareCodeUnits } from "@/shared/lib"

beforeEach(async () => {
  await seedGameCatalog({ characters: Object.values(teamUnits) })
})

let i18n: I18n

const saved: LegendaryEventTeam = {
  id: "team-1",
  laneId: "alpha",
  name: "Melee",
  sortOrder: 0,
  memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
  reserveUnitId: null,
  // Min 5 Hits (1) derives but is not stored.
  objectiveIndexes: [0],
  runDepths: [],
}

function renderEditor({
  team,
  onSubmit = vi.fn(async (): Promise<PlanMutationOutcome> => "saved"),
  onOpenChange = vi.fn(),
  estimateTeam,
  initialMemberUnitIds,
  initialObjectives,
  progress,
}: {
  initialMemberUnitIds?: readonly string[]
  initialObjectives?: readonly number[]
  progress?: LaneProgressView
  team?: LegendaryEventTeam
  onSubmit?: (
    draft: TeamDraft,
    shown: DepthEstimateContext
  ) => Promise<PlanMutationOutcome>
  onOpenChange?: (open: boolean) => void
  estimateTeam?: (memberUnitIds: readonly string[]) => ClearEstimate | null
} = {}) {
  const editor = (key: number) => (
    <TeamEditorDialog
      estimateTeam={estimateTeam}
      key={key}
      initialMemberUnitIds={initialMemberUnitIds}
      initialObjectives={initialObjectives}
      lane={teamLane}
      laneId="alpha"
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      onlyUnlockedDefault={false}
      open
      progress={progress}
      roster={undefined}
      run={2}
      team={team}
      teamNumber={3}
      units={teamUnitList}
    />
  )
  const view = render(editor(0), { wrapper: i18nWrapper(i18n) })
  /** Closes and reopens the editor (a fresh mount, as the page host does). */
  const reopen = () => view.rerender(editor(1))
  return { onSubmit, onOpenChange, reopen }
}

const tap = (unitId: string) => {
  const tile = screen
    .getAllByTestId("team-picker-tile")
    .find((element) => element.dataset.unit === unitId)!
  fireEvent.click(within(tile).getByTestId("team-picker-toggle"))
}
const nameInput = () => screen.getByTestId("team-editor-name")
/** The covered objectives' labels, as the default name lists them after the lane. */
const chips = () => {
  const parts = nameInput().getAttribute("placeholder")!.split(" · ").slice(1)
  return parts[0]?.startsWith("Team ") ? [] : parts
}
/** Picks `unitId` as the reserve: "Add a reserve" (tray or panel), then its row. */
const addReserve = (unitId: string) => {
  fireEvent.click(
    screen.queryByTestId("team-editor-tray-add-reserve") ??
      screen.getByTestId("team-editor-panel-add-reserve")
  )
  tap(unitId)
}
/** The member tiles' units, in grid order. */
const memberTiles = () =>
  screen
    .queryAllByTestId("team-picker-tile")
    .filter((element) => element.dataset.selected === "true")
    .map((element) => element.dataset.unit ?? "")

describe("TeamEditorDialog", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => setViewportWidth(1280))

  it("derives coverage from the members: A ticks all three, adding B drops No Resilient", () => {
    renderEditor()
    expect(chips()).toEqual([])
    expect(screen.queryByTestId("team-editor-coverage")).not.toBeInTheDocument()

    tap(teamUnits.a.id)
    expect(chips()).toEqual(["Melee", "Min 5 hits", "No Resilient"])

    tap(teamUnits.b.id)
    expect(chips()).toEqual(["Melee", "Min 5 hits"])
  })

  it("defaults the name to the covered objectives, else Team N", () => {
    renderEditor()
    expect(nameInput()).toHaveValue("Alpha · Team 3")
    tap(teamUnits.a.id)
    tap(teamUnits.b.id)
    expect(nameInput()).toHaveValue("Alpha · Melee · Min 5 hits")
  })

  it("opens a suggestion as a new team: members in order, coverage ticked, default name", async () => {
    const { onSubmit } = renderEditor({
      initialMemberUnitIds: [teamUnits.b.id, teamUnits.a.id, teamUnits.c.id],
    })
    expect(nameInput()).toHaveValue("Alpha · Melee · Min 5 hits")
    expect(chips()).toEqual(["Melee", "Min 5 hits"])
    expect(onSubmit).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(screen.getByTestId("team-editor-save"))
    })
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        memberUnitIds: [teamUnits.b.id, teamUnits.a.id, teamUnits.c.id],
        objectiveIndexes: [0, 1],
        name: "Alpha · Melee · Min 5 hits",
      }),
      expect.objectContaining({ estimate: null, fromEstimate: false })
    )
  })

  it("saves nothing when a suggestion's editor is cancelled", () => {
    const { onSubmit, onOpenChange } = renderEditor({
      initialMemberUnitIds: [teamUnits.a.id],
    })
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("reopens a saved team covering what its members derive, and saves that", async () => {
    const { onSubmit } = renderEditor({ team: saved })
    expect(nameInput()).toHaveValue("Melee")
    expect(chips()).toEqual(["Melee", "Min 5 hits"])
    await act(async () => {
      fireEvent.click(screen.getByTestId("team-editor-save"))
    })
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Melee", objectiveIndexes: [0, 1] }),
      expect.anything()
    )
  })

  it("covers an objective that newly derives when a member leaves", () => {
    renderEditor({ team: saved })
    tap(teamUnits.b.id)
    expect(chips()).toEqual(["Melee", "Min 5 hits", "No Resilient"])
  })

  it("refuses a sixth member and pulses the count badge", () => {
    renderEditor()
    for (const unit of ["a", "b", "c", "d", "e"] as const) {
      tap(teamUnits[unit].id)
    }
    const badge = () => screen.getByTestId("team-picker-count")
    expect(badge()).toHaveTextContent("5/5")
    expect(badge()).not.toHaveAttribute("data-pulse")
    tap(teamUnits.r.id)
    expect(badge()).toHaveTextContent("5/5")
    expect(badge()).toHaveAttribute("data-pulse", "1")
    expect(memberTiles()).toHaveLength(5)
  })

  it("keeps Save unavailable without members and saves a team covering no objective", async () => {
    const { onSubmit, onOpenChange } = renderEditor()
    expect(screen.getByTestId("team-editor-save")).toBeDisabled()

    // Resh is ranged and Beth is Resilient: the three share no objective.
    tap(teamUnits.r.id)
    tap(teamUnits.b.id)
    tap(teamUnits.c.id)
    fireEvent.click(
      within(screen.getByTestId("team-editor-depth")).getByTestId(
        "number-stepper-increase"
      )
    )
    await act(async () => {
      fireEvent.click(screen.getByTestId("team-editor-save"))
    })

    expect(onSubmit).toHaveBeenCalledWith(
      {
        name: "Alpha · Team 3",
        memberUnitIds: [teamUnits.r.id, teamUnits.b.id, teamUnits.c.id],
        reserveUnitId: null,
        objectiveIndexes: [],
        expectedBattleClears: 1,
      },
      expect.objectContaining({ estimate: null, fromEstimate: false })
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("stays open with the draft after a conflict and says the save was not applied", async () => {
    const onSubmit = vi.fn(async (): Promise<PlanMutationOutcome> => "conflict")
    const { onOpenChange } = renderEditor({ team: saved, onSubmit })
    fireEvent.change(nameInput(), { target: { value: "Renamed" } })

    await act(async () => {
      fireEvent.click(screen.getByTestId("team-editor-save"))
    })

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(nameInput()).toHaveValue("Renamed")
    expect(screen.getByTestId("team-editor-save")).toBeEnabled()
    expect(screen.getByTestId("team-editor-not-saved")).toHaveTextContent(
      "this team was not saved"
    )
  })

  describe.each([
    ["desktop", 1280],
    ["mobile", 390],
  ])("team minimum on %s", (_layout, width) => {
    beforeEach(() => setViewportWidth(width))
    const save = () => screen.getByTestId("team-editor-save")
    const count = () => screen.getByTestId("team-picker-count")
    const message = () => screen.queryByTestId("team-editor-needs-members")

    it("keeps Save unavailable with two members and a reserve, and says why", () => {
      renderEditor()
      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      addReserve(teamUnits.c.id)
      expect(
        screen
          .getAllByTestId("team-picker-tile")
          .find((element) => element.dataset.unit === teamUnits.c.id)
      ).toHaveAttribute("data-reserve", "true")
      expect(count()).toHaveTextContent("2/5 · at least 3")
      expect(message()).toHaveTextContent("A team needs at least 3 characters")
      expect(save()).toBeDisabled()
      expect(save()).toHaveAccessibleDescription(
        "A team needs at least 3 characters"
      )
    })

    it("shows no minimum on an empty team, only Save's description (audit D2)", () => {
      renderEditor()
      expect(count()).toHaveTextContent(/^0\/5$/)
      expect(screen.getByTestId("team-picker-count")).toHaveTextContent(
        /^0\/5$/
      )
      expect(save()).toBeDisabled()
      expect(save()).toHaveAccessibleDescription(
        "A team needs at least 3 characters"
      )
    })

    it("enables Save once a third member is added", () => {
      renderEditor()
      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      expect(save()).toBeDisabled()
      tap(teamUnits.c.id)
      expect(message()).not.toBeInTheDocument()
      expect(count()).toHaveTextContent("3/5")
      expect(count()).not.toHaveTextContent("at least")
      expect(save()).toBeEnabled()
    })

    it("makes Save unavailable again when a member of a three-member team is removed", () => {
      renderEditor({ team: saved })
      expect(save()).toBeEnabled()
      tap(teamUnits.c.id)
      expect(save()).toBeDisabled()
      expect(message()).toHaveTextContent("A team needs at least 3 characters")
    })
  })

  it("on desktop, shows the picker with the team panel at its right: Name, the team, Clear depth (create team B)", () => {
    renderEditor()
    const panel = screen.getByTestId("team-editor-panel")
    const picker = screen.getByTestId("team-unit-picker")
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(picker, panel)).toBe(true)
    const name = within(panel).getByTestId("team-editor-name")
    const team = within(panel).getByTestId("team-editor-panel-team")
    const depth = within(panel).getByTestId("team-editor-depth")
    expect(follows(name, team)).toBe(true)
    expect(follows(team, depth)).toBe(true)
    // One count, in the panel.
    expect(screen.getAllByTestId("team-picker-count")).toHaveLength(1)
    expect(within(team).getByTestId("team-picker-count")).toBeInTheDocument()

    tap(teamUnits.a.id)
    const rows = within(team).getAllByTestId("team-editor-panel-member")
    expect(rows.map((row) => row.dataset.unit)).toEqual([teamUnits.a.id])
    fireEvent.click(within(rows[0]!).getByRole("button", { name: /^Remove/ }))
    expect(
      within(team).queryAllByTestId("team-editor-panel-member")
    ).toHaveLength(0)
  })

  it("on desktop, picks a reserve from the list and lists it under the members", () => {
    renderEditor()
    tap(teamUnits.a.id)
    const add = screen.getByTestId("team-editor-panel-add-reserve")
    fireEvent.click(add)
    expect(add).toHaveAttribute("data-picking", "true")
    expect(add).toHaveTextContent("Stop picking a reserve")
    expect(screen.getByTestId("team-picker-reserve-hint")).toBeInTheDocument()
    tap(teamUnits.b.id)
    // Picking ends with the pick.
    expect(
      screen.queryByTestId("team-picker-reserve-hint")
    ).not.toBeInTheDocument()
    const rows = screen.getAllByTestId("team-editor-panel-member")
    expect(rows.map((row) => row.dataset.unit)).toEqual([
      teamUnits.a.id,
      teamUnits.b.id,
    ])
    expect(rows[1]).toHaveAttribute("data-reserve", "true")
    expect(
      screen.queryByTestId("team-editor-panel-add-reserve")
    ).not.toBeInTheDocument()
  })

  describe("on a phone (create team B)", () => {
    beforeEach(() => setViewportWidth(390))
    // No Resilient, Melee and Min 5 hits cleared in battles 1 and 2.
    const model = buildLanePointsModel(teamLane)
    const progress = buildSyncedLaneProgress(model, {
      encounters: [0, 1].map(() => ({
        objectivesCleared: [1, 2, 3],
        highScore: 0,
        encounterPoints: 0,
      })),
    })
    const estimateTeam = (memberUnitIds: readonly string[]): ClearEstimate => ({
      depth: memberUnitIds.length,
      sureDepth: memberUnitIds.length,
      stretchDepth: memberUnitIds.length,
      battleCount: 18,
      power: 100_000,
      balanceFactor: 1,
      marginAbovePct: 0,
      shortfallToNextPct: 0,
      calibrated: true,
    })
    const tray = () => screen.getByTestId("team-editor-tray")
    const pill = () => screen.getByTestId("team-editor-depth-pill")

    it("keeps the tray (portraits, reserve slot, count, depth pill) in the footer, outside the body", () => {
      renderEditor()
      const body = screen
        .getByTestId("team-editor")
        .querySelector('[data-slot="responsive-dialog-body"]')!
      expect(body).not.toContainElement(tray())
      expect(body).toContainElement(nameInput())
      expect(within(tray()).getByTestId("team-picker-count")).toHaveTextContent(
        /^0\/5$/
      )
      expect(screen.getAllByTestId("team-picker-count")).toHaveLength(1)
      expect(pill()).toHaveTextContent("No depth")

      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      const members = within(tray()).getAllByTestId("team-editor-tray-member")
      expect(members.map((member) => member.dataset.unit)).toEqual([
        teamUnits.a.id,
        teamUnits.b.id,
      ])
      // A tap on a portrait removes that member.
      fireEvent.click(members[0]!)
      expect(
        within(tray())
          .getAllByTestId("team-editor-tray-member")
          .map((member) => member.dataset.unit)
      ).toEqual([teamUnits.b.id])
    })

    it("sets the reserve from the dashed slot, and removes it with a tap", () => {
      renderEditor()
      tap(teamUnits.a.id)
      addReserve(teamUnits.b.id)
      const reserve = within(tray()).getByTestId("team-editor-tray-reserve")
      expect(reserve).toHaveAttribute("data-unit", teamUnits.b.id)
      fireEvent.click(reserve)
      expect(
        within(tray()).getByTestId("team-editor-tray-add-reserve")
      ).toBeInTheDocument()
    })

    it("starts the depth pill after the battles already cleared, marked estimate", () => {
      renderEditor({ estimateTeam, progress })
      for (const unit of [teamUnits.a, teamUnits.b, teamUnits.c, teamUnits.d])
        tap(unit.id)
      // Four members: estimated to 4; battles 1-2 cleared for Melee and Min 5 hits.
      expect(pill()).toHaveTextContent("3–4")
      expect(pill()).toHaveTextContent("estimate")
      expect(pill()).toHaveAttribute("data-estimated", "true")
    })

    it("opens the depth editor over the create sheet and keeps a stepped depth", async () => {
      const { onSubmit } = renderEditor({ estimateTeam })
      for (const unit of [teamUnits.a, teamUnits.b, teamUnits.c]) tap(unit.id)
      fireEvent.click(pill())
      const stepper = await screen.findByTestId("team-editor-depth-stepper")
      fireEvent.click(within(stepper).getByTestId("number-stepper-increase"))
      fireEvent.click(screen.getByTestId("team-editor-depth-done"))
      expect(pill()).toHaveTextContent("1–4")
      expect(pill()).not.toHaveAttribute("data-estimated")
      await act(async () => {
        fireEvent.click(screen.getByTestId("team-editor-save"))
      })
      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ expectedBattleClears: 4 }),
        expect.anything()
      )
    })
  })

  describe("estimate in the depth field", () => {
    // One battle per member: a three-member team is estimated at 3.
    const estimateTeam = (memberUnitIds: readonly string[]): ClearEstimate => ({
      depth: memberUnitIds.length,
      sureDepth: memberUnitIds.length,
      stretchDepth: memberUnitIds.length,
      battleCount: 18,
      power: 100_000,
      balanceFactor: 1,
      marginAbovePct: 12,
      shortfallToNextPct: 30,
      calibrated: true,
    })
    const depthField = () => screen.getByTestId("team-editor-depth")
    const depthInput = () =>
      within(depthField()).getByTestId("number-stepper-input")

    it("mirrors the card: the members' live estimate shows while no depth is set", () => {
      renderEditor({ estimateTeam })
      tap(teamUnits.a.id)
      expect(depthInput()).toHaveValue(1)
      expect(depthField()).toHaveAttribute("data-estimated", "true")
      tap(teamUnits.b.id)
      expect(depthInput()).toHaveValue(2)
      expect(screen.getByTestId("team-editor-depth-margin")).toHaveTextContent(
        "12% above battle 2 · 30% short of battle 3"
      )
    })

    it("saves a manual depth stepped from the estimate, and none when left on it", async () => {
      const { onSubmit } = renderEditor({ team: saved, estimateTeam })
      await act(async () => {
        fireEvent.click(screen.getByTestId("team-editor-save"))
      })
      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ expectedBattleClears: null }),
        expect.objectContaining({ estimate: 3, fromEstimate: true })
      )

      fireEvent.click(
        within(depthField()).getByTestId("number-stepper-increase")
      )
      expect(depthInput()).toHaveValue(4)
      await act(async () => {
        fireEvent.click(screen.getByTestId("team-editor-save"))
      })
      // The override log gets the estimate the depth was stepped from.
      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ expectedBattleClears: 4 }),
        expect.objectContaining({ estimate: 3, fromEstimate: true })
      )
    })

    it("offers Use estimate beside a manual depth", () => {
      renderEditor({
        team: {
          ...saved,
          runDepths: [
            {
              run: 2,
              expectedBattleClears: 9,
              expectedBattleClearsSource: "manual",
              recordedAt: "2026-10-01T00:00:00Z",
            },
          ],
        },
        estimateTeam,
      })
      expect(depthInput()).toHaveValue(9)
      expect(screen.getByTestId("team-editor-depth-hint")).toHaveTextContent(
        "estimate ~3"
      )
      fireEvent.click(screen.getByTestId("team-editor-depth-use-estimate"))
      expect(depthInput()).toHaveValue(3)
      expect(depthField()).toHaveAttribute("data-estimated", "true")
    })
  })

  describe("footer (spec: the editor keeps its team and actions in view)", () => {
    it("shows Save and add another, Cancel and Save team for a new team", () => {
      renderEditor()
      const actions = screen.getByTestId("team-editor-actions")
      expect(
        within(actions)
          .getAllByRole("button")
          .map((button) => button.textContent)
      ).toEqual(["Save and add another", "Cancel", "Save team"])
    })

    it("says at least 3 below three members", () => {
      renderEditor()
      tap(teamUnits.a.id)
      expect(screen.getByTestId("team-picker-count")).toHaveTextContent(
        "1/5 · at least 3"
      )
      expect(screen.getByTestId("team-editor-needs-members")).toHaveTextContent(
        "A team needs at least 3 characters"
      )
    })

    it("offers only Cancel and Save when editing a team", () => {
      renderEditor({ team: saved })
      expect(screen.queryByTestId("team-editor-save-another")).toBeNull()
      expect(
        within(screen.getByTestId("team-editor-actions"))
          .getAllByRole("button")
          .map((button) => button.textContent)
      ).toEqual(["Cancel", "Save team"])
    })

    it("gives the actions 44px touch targets on mobile", () => {
      setViewportWidth(390)
      renderEditor()
      for (const button of within(
        screen.getByTestId("team-editor-actions")
      ).getAllByRole("button"))
        expect(button).toHaveClass("h-11")
    })
  })

  it("folds Only unlocked and Sort under an Options disclosure on phones, inside the editor", () => {
    setViewportWidth(390)
    renderEditor()
    const options = screen.getByTestId("team-picker-options")
    const panel = screen.getByTestId("team-picker-options-panel")
    expect(options).toHaveAttribute("aria-expanded", "false")
    expect(panel).not.toBeVisible()
    fireEvent.click(options)
    expect(options).toHaveAttribute("aria-expanded", "true")
    // In the editor's own body, not a second sheet over it.
    expect(screen.getByTestId("team-editor")).toContainElement(panel)
    expect(within(panel).getByRole("radio", { name: "Unlocked" })).toBeVisible()
  })

  describe("Save and add another (spec: builds teams in a row)", () => {
    const saveAnother = () => screen.getByTestId("team-editor-save-another")
    const chip = (label: string) =>
      screen
        .getAllByTestId("team-picker-objective-chip")
        .find((element) => element.textContent.includes(label))!

    it("saves, then clears the draft for the next team and keeps the chips and search", async () => {
      const { onSubmit, onOpenChange } = renderEditor()
      await screen.findByText("Gimel")
      expect(saveAnother()).toBeDisabled()
      fireEvent.click(chip("Melee"))
      fireEvent.change(screen.getByTestId("team-picker-search"), {
        target: { value: "e" },
      })
      fireEvent.click(screen.getByRole("radio", { name: "Unlocked" }))
      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      tap(teamUnits.c.id)
      fireEvent.click(
        within(screen.getByTestId("team-editor-depth")).getByTestId(
          "number-stepper-increase"
        )
      )
      fireEvent.change(nameInput(), { target: { value: "First" } })
      expect(saveAnother()).toBeEnabled()

      await act(async () => {
        fireEvent.click(saveAnother())
      })

      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "First",
          memberUnitIds: [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id],
          expectedBattleClears: 1,
        }),
        expect.anything()
      )
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(memberTiles()).toHaveLength(0)
      expect(nameInput()).toHaveValue("Alpha · Team 3")
      expect(
        within(screen.getByTestId("team-editor-depth")).getByTestId(
          "number-stepper-input"
        )
      ).toHaveValue(null)
      expect(chip("Melee")).toHaveAttribute("aria-checked", "true")
      expect(screen.getByTestId("team-picker-search")).toHaveValue("e")
      expect(screen.getByRole("radio", { name: "Unlocked" })).toBeChecked()
      expect(screen.getByTestId("team-picker-search")).toHaveFocus()
      expect(saveAnother()).toBeDisabled()
    })

    it("keeps the draft after a conflict and says the save was not applied", async () => {
      const onSubmit = vi.fn(
        async (): Promise<PlanMutationOutcome> => "conflict"
      )
      const { onOpenChange } = renderEditor({ onSubmit })
      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      tap(teamUnits.c.id)

      await act(async () => {
        fireEvent.click(saveAnother())
      })

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(memberTiles().toSorted(compareCodeUnits)).toEqual(
        [teamUnits.a.id, teamUnits.b.id, teamUnits.c.id].toSorted(
          compareCodeUnits
        )
      )
      expect(screen.getByTestId("team-editor-not-saved")).toHaveTextContent(
        "this team was not saved"
      )
    })

    it("keeps the draft after an error", async () => {
      const onSubmit = vi.fn(async (): Promise<PlanMutationOutcome> => "error")
      renderEditor({ onSubmit })
      tap(teamUnits.a.id)
      tap(teamUnits.b.id)
      tap(teamUnits.c.id)
      await act(async () => {
        fireEvent.click(saveAnother())
      })
      expect(memberTiles()).toHaveLength(3)
      expect(saveAnother()).toBeEnabled()
    })
  })

  it("does not focus the name field on opening, and prefixes the default name with the lane", () => {
    renderEditor({ team: saved })
    expect(nameInput()).not.toHaveFocus()
    expect(screen.getByTestId("team-editor")).toHaveFocus()
    renderEditor()
    expect(screen.getAllByTestId("team-editor-name").at(-1)).toHaveAttribute(
      "placeholder",
      "Alpha · Team 3"
    )
  })

  describe("objective chips (spec: the picker filter composes with the other controls)", () => {
    const chip = (label: string) =>
      screen
        .getAllByTestId("team-picker-objective-chip")
        .find((element) => element.textContent.includes(label))!

    it("lets a dimmed unit be picked, which drops Melee from the coverage", () => {
      renderEditor()
      fireEvent.click(chip("Melee"))
      const resh = screen
        .getAllByTestId("team-picker-tile")
        .find((element) => element.dataset.unit === teamUnits.r.id)!
      expect(resh).toHaveAttribute("data-dimmed", "true")
      tap(teamUnits.r.id)
      expect(memberTiles()).toEqual([teamUnits.r.id])
      expect(chips()).not.toContain("Melee")
    })

    it("starts from a suggestion's objectives", () => {
      renderEditor({
        initialMemberUnitIds: [teamUnits.a.id],
        initialObjectives: [0],
      })
      expect(chip("Melee")).toHaveAttribute("aria-checked", "true")
      expect(chip("Min 5 hits")).toHaveAttribute("aria-checked", "false")
    })

    it("starts from an edited team's objectives", () => {
      renderEditor({ team: saved })
      expect(chip("Melee")).toHaveAttribute("aria-checked", "true")
      expect(chip("Min 5 hits")).toHaveAttribute("aria-checked", "false")
    })

    it("resets the selection when the editor is closed and reopened", () => {
      const { reopen } = renderEditor()
      fireEvent.click(chip("Melee"))
      expect(chip("Melee")).toHaveAttribute("aria-checked", "true")
      reopen()
      expect(
        screen
          .getAllByTestId("team-picker-objective-chip")
          .every((element) => element.getAttribute("aria-checked") === "false")
      ).toBe(true)
    })
  })
})
