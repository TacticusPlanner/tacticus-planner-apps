import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { battleIdSchema, unitIdSchema } from "@workspace/game-domain/schemas"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { describe, expect, it, vi } from "vitest"

import type * as TeamEditor from "@/features/team-editor"
import type { PickerUnit } from "@/features/team-editor"

import type { ByHandBattle } from "../../model/hre-by-hand"
import { ByHandTeamsDialog } from "./by-hand-teams-dialog"

const unit = (id: string, trait: string): PickerUnit => ({
  kind: "character",
  id,
  name: id,
  searchNames: [id],
  faction: "Necrons",
  alliance: "Xenos",
  rarity: "Epic",
  owned: true,
  traits: [trait],
  attack: {
    meleeHits: 1,
    rangedHits: null,
    range: null,
    movement: 3,
    damageTypes: ["Power"],
  },
})

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string, values?: Record<string, unknown>) =>
      values && !("defaultValue" in values)
        ? `${key}|${Object.values(values).join("|")}`
        : key,
  }),
}))
vi.mock("@/features/team-editor", async (importOriginal) => ({
  ...(await importOriginal<typeof TeamEditor>()),
  usePickerUnits: () => ({
    status: "ready",
    data: {
      roster: null,
      units: [
        unit("strong", "Flying"),
        unit("middle", "Mechanical"),
        unit("weak", "Mechanical"),
        unit("tiny", "Mechanical"),
        unit("notAllowed", "Psyker"),
      ],
    },
  }),
}))
vi.mock("@/shared/unit-name", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useUnitName: () => (_: string, id: string) => id,
}))

const battle: ByHandBattle = {
  battleId: battleIdSchema.parse("I30"),
  team: [],
  teamPower: 100,
  maxPower: 100,
  chance: 0.7,
  points: 42,
  raidPoints: 36,
  search: {
    slots: 2,
    maxPower: 100,
    candidates: [
      ["strong", 80],
      ["middle", 60],
      ["weak", 30],
      ["tiny", 10],
    ].map(([id, power]) => ({
      id: unitIdSchema.parse(id),
      power: Number(power),
      multiplier: 1,
    })),
    chanceOf: (team) =>
      team.reduce((total, { power }) => total + power, 0) / 100,
  },
}
const onClose = vi.fn()
const renderDialog = () =>
  render(
    <TooltipProvider>
      <ByHandTeamsDialog
        battle={battle}
        battleName="Indomitus 30"
        onClose={onClose}
        unitView={(unitId) => ({ kind: "character", unitId, owned: true })}
      />
    </TooltipProvider>
  )
const teams = () => screen.queryAllByTestId("hre-by-hand-teams-team")
const lockOf = (name: string, scope: HTMLElement) =>
  within(scope).queryByRole("checkbox", {
    name: `payoff.byHand.teams.lockUnit|${name}`,
  })

describe("ByHandTeamsDialog", () => {
  it("keeps a tapped character in every team of the next roll, until it is unlocked", async () => {
    const user = userEvent.setup()
    renderDialog()
    // strong + tiny, middle + weak and middle + tiny are the teams with a fair chance.
    expect(teams()).toHaveLength(3)
    const withStrong = teams().find((team) => lockOf("strong", team))
    await user.click(lockOf("strong", withStrong as HTMLElement) as HTMLElement)
    expect(teams()).toHaveLength(3)
    await user.click(screen.getByTestId("hre-by-hand-teams-reroll"))
    expect(teams()).toHaveLength(1)
    expect(lockOf("strong", teams()[0] as HTMLElement)).toBeChecked()
    expect(lockOf("tiny", teams()[0] as HTMLElement)).not.toBeChecked()

    await user.click(
      screen.getByRole("button", {
        name: "payoff.byHand.teams.unlock|strong",
      })
    )
    expect(screen.queryByTestId("hre-by-hand-teams-locked")).toBeNull()
    await user.click(screen.getByTestId("hre-by-hand-teams-reroll"))
    expect(teams()).toHaveLength(3)
  })

  it("fills the open slots with the filtered trait only", async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByTestId("hre-by-hand-teams-filters"))
    await user.click(screen.getByTestId("team-filter-trait"))
    expect(
      screen.queryByRole("option", { name: "traits:Psyker" })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("option", { name: "traits:Mechanical" }))
    expect(teams()).toHaveLength(2)
    expect(teams().some((team) => lockOf("strong", team))).toBe(false)
    await user.click(screen.getByTestId("team-filter-trait"))
    await user.click(screen.getByRole("option", { name: "traits:Flying" }))
    expect(teams()).toHaveLength(1)
    expect(teams()[0]).toHaveTextContent("payoff.byHand.chance|80%")
  })

  it("closes", async () => {
    renderDialog()
    await userEvent.click(
      screen.getByRole("button", { name: "common:common.close" })
    )
    expect(onClose).toHaveBeenCalled()
  })
})
