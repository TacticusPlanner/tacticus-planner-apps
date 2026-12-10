import { useState } from "react"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  teamLane,
  teamUnitList,
  teamUnits,
} from "@/test/fixtures/legendary-event-teams"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import {
  initialEditorDraft,
  toggleMember,
  toggleReserve,
} from "../model/team-editor-draft"
import type { PickerEstimates, PickerGoalsPreview } from "../model/team-picker"
import { TeamUnitPicker } from "./team-unit-picker"

// Effective power by unit for the Power sort; the real formula needs the unit-power dataset.
const POWER: Record<string, number> = { unitA: 10_000, unitR: 30_000 }
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  unitEffectivePower: (unitId: string) => POWER[unitId] ?? 0,
}))

beforeEach(async () => {
  await seedGameCatalog({ characters: Object.values(teamUnits) })
})

let i18n: I18n
const context = { lane: teamLane, units: teamUnitList }

function Harness({
  roster,
  goalsPreview,
  goalLines,
  estimates,
  units = teamUnitList,
  initialMembers = [],
  pickingReserve = false,
}: {
  initialMembers?: string[]
  pickingReserve?: boolean
  roster?: { unitId: string }[]
  units?: typeof teamUnitList
  goalsPreview?: PickerGoalsPreview
  goalLines?: (unitId: string) => readonly string[]
  estimates?: PickerEstimates
}) {
  const [draft, setDraft] = useState(() => ({
    ...initialEditorDraft(undefined, 1, context),
    memberUnitIds: initialMembers,
  }))
  return (
    <TeamUnitPicker
      estimates={estimates}
      goalLines={goalLines}
      goalsPreview={goalsPreview}
      lane={teamLane}
      memberUnitIds={draft.memberUnitIds}
      onToggleMember={(unitId) => {
        const result = toggleMember(draft, unitId, context)
        setDraft(result.draft)
        return !result.refused
      }}
      onToggleReserve={(unitId) =>
        setDraft((current) => toggleReserve(current, unitId, context))
      }
      onlyUnlockedDefault={false}
      pickingReserve={pickingReserve}
      reserveUnitId={draft.reserveUnitId}
      roster={roster as never}
      units={units}
    />
  )
}

/** A synced roster entry: Gold 1 at Epic. */
const owned = (unitId: string) => ({
  unitId,
  rank: "Gold1",
  progressionIndex: "Epic:RedOneStar",
})

const tile = (unitId: string) =>
  screen
    .getAllByTestId("team-picker-tile")
    .find((element) => element.dataset.unit === unitId)!
const tap = (unitId: string) =>
  fireEvent.click(within(tile(unitId)).getByTestId("team-picker-toggle"))

describe("TeamUnitPicker", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("lists only the lane's allowed units as checkbox rows (create team B)", () => {
    render(<Harness />, { wrapper: i18nWrapper(i18n) })
    const ids = screen
      .getAllByTestId("team-picker-tile")
      .map((element) => element.dataset.unit)
    expect(ids).not.toContain(teamUnits.x.id)
    expect(ids).toHaveLength(6)
    const row = within(tile(teamUnits.a.id)).getByTestId("team-picker-toggle")
    expect(row).toHaveAttribute("role", "checkbox")
    expect(row).toHaveAttribute("aria-checked", "false")
    tap(teamUnits.a.id)
    expect(row).toHaveAttribute("aria-checked", "true")
    expect(tile(teamUnits.a.id)).toHaveAttribute("data-selected", "true")
  })

  it("sets the reserve with a tap while the editor picks one, apart from the members", () => {
    const { rerender } = render(<Harness initialMembers={[teamUnits.a.id]} />, {
      wrapper: i18nWrapper(i18n),
    })
    expect(
      screen.queryByTestId("team-picker-reserve-hint")
    ).not.toBeInTheDocument()
    rerender(<Harness initialMembers={[teamUnits.a.id]} pickingReserve />)
    expect(screen.getByTestId("team-picker-reserve-hint")).toHaveTextContent(
      "Tap a unit to make it the reserve."
    )
    tap(teamUnits.r.id)

    expect(tile(teamUnits.a.id)).toHaveAttribute("data-selected", "true")
    expect(tile(teamUnits.a.id)).not.toHaveAttribute("data-reserve")
    expect(tile(teamUnits.r.id)).toHaveAttribute("data-reserve", "true")
    expect(tile(teamUnits.r.id)).not.toHaveAttribute("data-selected")
    expect(
      within(tile(teamUnits.r.id)).getByTestId("team-picker-toggle")
    ).toHaveAttribute("aria-checked", "true")
  })

  it("lists a member the lane no longer allows above the grid, with a remove button", () => {
    render(<Harness initialMembers={[teamUnits.a.id, "retiredUnit"]} />, {
      wrapper: i18nWrapper(i18n),
    })
    const listed = screen.getAllByTestId("team-picker-selected-unit")
    expect(listed.map((element) => element.dataset.unit)).toEqual([
      "retiredUnit",
    ])
    fireEvent.click(within(listed[0]!).getByRole("button"))
    expect(screen.queryByTestId("team-picker-selected")).not.toBeInTheDocument()
    expect(tile(teamUnits.a.id)).toHaveAttribute("data-selected", "true")
  })

  it("searches by name and hides locked units when only unlocked is on", async () => {
    render(<Harness roster={[owned(teamUnits.a.id)]} />, {
      wrapper: i18nWrapper(i18n),
    })
    await screen.findByText("Beth")
    expect(tile(teamUnits.b.id)).toHaveAttribute("data-locked", "true")

    fireEvent.change(screen.getByTestId("team-picker-search"), {
      target: { value: "bet" },
    })
    expect(
      screen.getAllByTestId("team-picker-tile").map((el) => el.dataset.unit)
    ).toEqual([teamUnits.b.id])

    fireEvent.change(screen.getByTestId("team-picker-search"), {
      target: { value: "" },
    })
    fireEvent.click(screen.getByRole("radio", { name: "Unlocked" }))
    expect(
      screen.getAllByTestId("team-picker-tile").map((el) => el.dataset.unit)
    ).toEqual([teamUnits.a.id])
  })

  it("starts from the page's Goals Preview and can be turned off in the picker", async () => {
    const onToggle = vi.fn()
    render(
      <Harness
        goalLines={(unitId) => (unitId === teamUnits.b.id ? ["Unlock"] : [])}
        goalsPreview={{
          enabled: true,
          available: true,
          roster: [
            {
              unitId: teamUnits.a.id,
              rank: "Gold1",
              progressionIndex: "Epic:RedOneStar",
            },
            {
              unitId: teamUnits.b.id,
              rank: "Stone1",
              progressionIndex: "Common:None",
            },
          ] as never,
          previewed: new Set([teamUnits.b.id]),
          clearsOf: (unitId) => (unitId === teamUnits.b.id ? 2 : 6),
          onToggle,
        }}
        roster={[owned(teamUnits.a.id)]}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    await screen.findByText("Beth")
    expect(screen.getByTestId("team-picker-goals-preview")).toBeChecked()
    expect(tile(teamUnits.b.id)).not.toHaveAttribute("data-locked")
    expect(tile(teamUnits.b.id)).toHaveAttribute("data-preview", "true")
    expect(
      within(tile(teamUnits.b.id)).getByTestId("team-picker-preview-marker")
    ).toBeInTheDocument()
    expect(
      within(tile(teamUnits.b.id)).getByTestId("event-board-unit")
    ).toHaveAttribute("data-rank", "Stone1")
    expect(
      within(tile(teamUnits.b.id)).getByRole("img", { name: "Goals: Unlock" })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("team-picker-goals-preview"))
    expect(onToggle).toHaveBeenCalledWith(false)
    expect(tile(teamUnits.b.id)).toHaveAttribute("data-locked", "true")
    expect(
      within(tile(teamUnits.b.id)).getByTestId("event-board-unit")
    ).toHaveAttribute("data-owned", "false")
    // The synced roster's owned unit keeps its rarity and rank, with no preview marker.
    expect(
      within(tile(teamUnits.a.id)).getByTestId("event-board-unit")
    ).toHaveAttribute("data-rank", "Gold1")
    expect(
      screen.queryByTestId("team-picker-preview-marker")
    ).not.toBeInTheDocument()
  })

  describe("unit strength and sort", () => {
    const withPower: PickerEstimates = {
      clearsOf: (unitId) => (unitId === teamUnits.a.id ? 9 : null),
      config: { unitPower: {} } as never,
    }
    const listed = () =>
      screen.getAllByTestId("team-picker-tile").map((el) => el.dataset.unit)

    it("shows an owned unit as the board's tile, without estimated clears (feedback Dec 10)", async () => {
      render(
        <Harness estimates={withPower} roster={[owned(teamUnits.a.id)]} />,
        { wrapper: i18nWrapper(i18n) }
      )
      await screen.findByText("Beth")
      const chip = within(tile(teamUnits.a.id)).getByTestId("event-board-unit")
      expect(chip).toHaveAttribute("data-layout", "pick")
      expect(chip).toHaveAttribute("data-owned", "true")
      expect(chip).toHaveAttribute("data-rank", "Gold1")
      expect(tile(teamUnits.a.id)).not.toHaveTextContent("~9")
      expect(
        within(tile(teamUnits.b.id)).getByTestId("event-board-unit")
      ).toHaveAttribute("data-owned", "false")
    })

    it("orders by power by default, and by points left on request", async () => {
      render(
        <Harness
          estimates={withPower}
          roster={[owned(teamUnits.a.id), owned(teamUnits.r.id)]}
        />,
        { wrapper: i18nWrapper(i18n) }
      )
      await screen.findByText("Beth")
      // R (30,000) leads on power; A (90 per battle) leads on points.
      expect(listed().slice(0, 2)).toEqual([teamUnits.r.id, teamUnits.a.id])
      fireEvent.click(screen.getByTestId("team-picker-sort-points"))
      expect(listed()[0]).toBe(teamUnits.a.id)
      fireEvent.click(screen.getByTestId("team-picker-sort-power"))
      expect(listed()[0]).toBe(teamUnits.r.id)
    })

    it("disables Power with the reason when power data is unavailable", async () => {
      render(<Harness roster={[owned(teamUnits.a.id)]} />, {
        wrapper: i18nWrapper(i18n),
      })
      await screen.findByText("Beth")
      const power = screen.getByTestId("team-picker-sort-power")
      expect(power).toHaveAttribute("aria-disabled", "true")
      expect(power).toHaveAccessibleDescription("Power data unavailable")
      fireEvent.click(power)
      expect(screen.getByTestId("team-picker-sort-points")).toHaveAttribute(
        "data-state",
        "on"
      )
      expect(power).toHaveAttribute("data-state", "off")
    })
  })

  describe("objective chips", () => {
    const chip = (label: string) =>
      screen
        .getAllByTestId("team-picker-objective-chip")
        .find((element) => element.textContent.includes(label))!
    const listed = () =>
      screen.getAllByTestId("team-picker-tile").map((el) => el.dataset.unit)

    it("shows the lane's objectives with their scores and counts, none selected", async () => {
      render(<Harness />, { wrapper: i18nWrapper(i18n) })
      await screen.findByText("Beth")
      const chips = screen.getAllByTestId("team-picker-objective-chip")
      expect(chips.map((element) => element.dataset.index)).toEqual([
        "0",
        "1",
        "2",
      ])
      expect(
        chips.every(
          (element) => element.getAttribute("aria-checked") === "false"
        )
      ).toBe(true)
      // Melee: every allowed unit but Resh (ranged).
      expect(chip("Melee")).toHaveAttribute("data-count", "5")
      expect(chip("Melee")).toHaveAccessibleName("Melee: 5 units satisfy it")
      expect(screen.queryAllByTestId("team-picker-tile")).not.toHaveLength(0)
      expect(
        screen
          .getAllByTestId("team-picker-tile")
          .some((element) => element.dataset.dimmed === "true")
      ).toBe(false)
    })

    it("lists only the search matches, those satisfying Melee first", async () => {
      render(<Harness />, { wrapper: i18nWrapper(i18n) })
      await screen.findByText("Beth")
      fireEvent.change(screen.getByTestId("team-picker-search"), {
        target: { value: "h" },
      })
      // Aleph, Beth, Resh and He contain "h", in points order.
      expect(listed()).toEqual([
        teamUnits.a.id,
        teamUnits.e.id,
        teamUnits.b.id,
        teamUnits.r.id,
      ])
      expect(chip("Melee")).toHaveAttribute("data-count", "3")

      // No Resilient lifts Resh above Beth (Resilient), which follows dimmed.
      fireEvent.click(chip("No Resilient"))
      expect(listed()).toEqual([
        teamUnits.a.id,
        teamUnits.e.id,
        teamUnits.r.id,
        teamUnits.b.id,
      ])
      expect(tile(teamUnits.b.id)).toHaveAttribute("data-dimmed", "true")
      // The counts follow the selection: Aleph and He are Melee and not Resilient.
      expect(chip("Melee")).toHaveAttribute("data-count", "2")
      expect(chip("No Resilient")).toHaveAttribute("data-count", "3")
      fireEvent.click(chip("No Resilient"))
      expect(chip("Melee")).toHaveAttribute("data-count", "3")

      fireEvent.click(chip("Melee"))
      expect(chip("Melee")).toHaveAttribute("aria-checked", "true")
      expect(listed()).toEqual([
        teamUnits.a.id,
        teamUnits.e.id,
        teamUnits.b.id,
        teamUnits.r.id,
      ])
      expect(tile(teamUnits.r.id)).toHaveAttribute("data-dimmed", "true")
      expect(
        within(tile(teamUnits.r.id)).getByTestId("team-picker-toggle")
      ).toHaveAccessibleDescription("Does not satisfy Melee")
      expect(tile(teamUnits.a.id)).not.toHaveAttribute("data-dimmed")
      // Dividers name the matching units and separate the others.
      const meets = screen.getByTestId("team-picker-matching-divider")
      expect(meets).toHaveTextContent("Meets Melee")
      expect(meets.nextElementSibling).toBe(tile(teamUnits.a.id))
      const divider = screen.getByTestId("team-picker-not-matching-divider")
      expect(divider).toHaveTextContent("Other units")
      expect(divider.previousElementSibling).toBe(tile(teamUnits.b.id))
      expect(divider.nextElementSibling).toBe(tile(teamUnits.r.id))
      fireEvent.click(chip("Melee"))
      expect(
        screen.queryByTestId("team-picker-not-matching-divider")
      ).not.toBeInTheDocument()
      expect(
        screen.queryByTestId("team-picker-matching-divider")
      ).not.toBeInTheDocument()
    })

    it("keeps a dimmed unit selectable", async () => {
      render(<Harness />, { wrapper: i18nWrapper(i18n) })
      await screen.findByText("Beth")
      fireEvent.click(chip("Melee"))
      tap(teamUnits.r.id)
      expect(tile(teamUnits.r.id)).toHaveAttribute("data-selected", "true")
    })

    it("counts only unlocked units while Only unlocked is on", async () => {
      render(
        <Harness roster={[owned(teamUnits.a.id), owned(teamUnits.r.id)]} />,
        { wrapper: i18nWrapper(i18n) }
      )
      await screen.findByText("Beth")
      fireEvent.click(screen.getByRole("radio", { name: "Unlocked" }))
      expect(chip("Melee")).toHaveAttribute("data-count", "1")
      expect(listed()).toEqual([teamUnits.a.id, teamUnits.r.id])
    })
  })

  describe("tier and support markers (spec: picker rows mark tier and support traits)", () => {
    const withTrait = (id: string, ...traits: string[]) =>
      ({
        ...teamUnitList.find((unit) => unit.id === id)!,
        traits,
      }) as (typeof teamUnitList)[number]
    // Aleph: S-tier healer; He: untiered mechanic; Dalet: A-tier healer the roster lacks.
    const units = teamUnitList.map((unit) => {
      if (unit.id === teamUnits.a.id) return withTrait(unit.id, "Healer")
      if (unit.id === teamUnits.e.id) return withTrait(unit.id, "Mechanic")
      if (unit.id === teamUnits.d.id) return withTrait(unit.id, "Healer")
      return unit
    })
    const estimates: PickerEstimates = {
      clearsOf: () => null,
      config: {
        hordeTiers: new Map([
          [teamUnits.a.id, "S"],
          [teamUnits.d.id, "A"],
        ]),
      } as never,
    }
    const markers = (unitId: string) =>
      within(tile(unitId)).queryByTestId("team-picker-markers")
    // The chip names its support traits (its trait icons need the trait catalog).
    const chip = (unitId: string) =>
      within(tile(unitId)).getByTestId("event-board-unit")

    it("marks the tier beside the row, the healer on the unit as the board does", () => {
      render(<Harness estimates={estimates} units={units} />, {
        wrapper: i18nWrapper(i18n),
      })
      const tier = within(markers(teamUnits.a.id)!).getByTestId(
        "team-picker-tier"
      )
      expect(tier).toHaveAttribute("data-tier", "S")
      expect(tier).toHaveTextContent("Tier S")
      expect(chip(teamUnits.a.id)).toHaveAccessibleName(/Healer/)
    })

    it("shows only the trait for an untiered mechanic, and nothing for a plain unit", () => {
      render(<Harness estimates={estimates} units={units} />, {
        wrapper: i18nWrapper(i18n),
      })
      expect(markers(teamUnits.e.id)).toBeNull()
      expect(chip(teamUnits.e.id)).toHaveAccessibleName(/Mechanic/)
      expect(markers(teamUnits.c.id)).toBeNull()
      expect(chip(teamUnits.c.id)).not.toHaveAccessibleName(/Healer|Mechanic/)
    })

    it("marks a locked unit too", async () => {
      render(
        <Harness
          estimates={estimates}
          roster={[owned(teamUnits.a.id)]}
          units={units}
        />,
        { wrapper: i18nWrapper(i18n) }
      )
      await screen.findByText("Beth")
      expect(tile(teamUnits.d.id)).toHaveAttribute("data-locked", "true")
      expect(
        within(markers(teamUnits.d.id)!).getByTestId("team-picker-tier")
      ).toHaveAttribute("data-tier", "A")
      expect(chip(teamUnits.d.id)).toHaveAccessibleName(/Healer/)
    })

    it("shows no tier badge without estimates", () => {
      render(<Harness units={units} />, { wrapper: i18nWrapper(i18n) })
      expect(markers(teamUnits.a.id)).toBeNull()
    })
  })
})
