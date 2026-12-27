import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { battleIdSchema, unitIdSchema } from "@workspace/game-domain/schemas"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ByHandBattle } from "../../model/hre-by-hand"
import type { HreByHandState } from "../../model/use-hre-by-hand"
import { ByHandSection } from "./by-hand-section"

const mocks = vi.hoisted(() => ({
  state: { status: "loading" } as HreByHandState,
  reads: 0,
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key}|${Object.values(values).join("|")}` : key,
  }),
}))
vi.mock("../../model/use-hre-by-hand", () => ({
  useHreByHand: () => {
    mocks.reads += 1
    return mocks.state
  },
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_: string, id: string) => id.toUpperCase(),
}))

const row = (index: number): ByHandBattle => ({
  battleId: battleIdSchema.parse(`I${index}`),
  team: ["b", "c"].map((id) => unitIdSchema.parse(id)),
  teamPower: 129_843.4,
  maxPower: 136_803.3,
  chance: 0.69,
  points: 42,
  raidPoints: 36,
})
const ready = (battles: ByHandBattle[]): HreByHandState => ({
  status: "ready",
  battles,
  unitView: (unitId) => ({ kind: "character", unitId, owned: true }),
  locationsByBattleId: new Map(),
})
const renderSection = () =>
  render(
    <TooltipProvider>
      <ByHandSection
        onShowLocation={vi.fn()}
        raids={{ pointsByBattleId: new Map(), skullsByBattleId: new Map() }}
        rosterAt={() => []}
        scoring={{
          perEnergy: 3,
          perSkull: 1,
          perSkullLightning: 1,
          enemyPowerTable: [],
        }}
      />
    </TooltipProvider>
  )

describe("ByHandSection", () => {
  beforeEach(() => {
    mocks.reads = 0
    mocks.state = ready([row(30)])
  })

  it("searches the teams only once it opens", async () => {
    renderSection()
    expect(mocks.reads).toBe(0)
    await userEvent.click(screen.getByTestId("hre-by-hand-toggle"))
    expect(mocks.reads).toBeGreaterThan(0)
  })

  it("shows a battle's team, its power, chance and points against a raid's", async () => {
    renderSection()
    await userEvent.click(screen.getByTestId("hre-by-hand-toggle"))
    const item = within(screen.getByTestId("hre-by-hand-I30"))
    expect(item.getByRole("button", { name: "B, C" })).toBeInTheDocument()
    const details = screen.getByTestId("hre-by-hand-I30-details")
    expect(details).toHaveTextContent("payoff.byHand.power|129,843|136,803")
    expect(details).toHaveTextContent("payoff.byHand.chance|69%")
    expect(details).toHaveTextContent("payoff.byHand.raid|36")
    expect(details).toHaveTextContent("hse.raids.points|42")
  })

  it("pages a long list and says when it is empty", async () => {
    mocks.state = ready(
      Array.from({ length: 12 }, (_, index) => row(index + 1))
    )
    const { unmount } = renderSection()
    await userEvent.click(screen.getByTestId("hre-by-hand-toggle"))
    const list = within(screen.getByTestId("hre-by-hand-list"))
    expect(list.getAllByRole("listitem")).toHaveLength(10)
    await userEvent.click(screen.getByTestId("hre-by-hand-paging-next"))
    expect(list.getAllByRole("listitem")).toHaveLength(12)
    unmount()

    mocks.state = ready([])
    renderSection()
    await userEvent.click(screen.getByTestId("hre-by-hand-toggle"))
    expect(screen.getByText("payoff.byHand.none")).toBeInTheDocument()
    expect(screen.queryByTestId("hre-by-hand-list")).toBeNull()
  })
})
