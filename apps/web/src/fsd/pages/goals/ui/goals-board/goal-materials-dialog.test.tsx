import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { upgradeIdSchema } from "@workspace/game-domain"

import { seedGameCatalog } from "@/test/seed"

const { stateRef } = vi.hoisted(() => ({
  stateRef: { current: undefined as unknown },
}))
vi.mock("@/features/goal-planning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-planning")>()),
  useGoalMaterials: () => stateRef.current,
}))
// Where-to-farm reads the raid plan and has its own tests.
vi.mock("@/features/daily-raids", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/daily-raids")>()),
  PlannedMaterialDetailsBody: ({ resourceId }: { resourceId: string }) => (
    <div>Where to farm {resourceId}</div>
  ),
}))

import type {
  GoalMaterial,
  GoalMaterialsState,
  GoalRow,
  usePlanInsights,
} from "@/features/goal-planning"
import { UNKNOWN_PROGRESS } from "@/features/goal-planning"
import { GoalMaterialsDialog } from "./goal-materials-dialog"

const retry = vi.fn()
const onOpenChange = vi.fn()
const plan = { retry } as unknown as ReturnType<typeof usePlanInsights>

const row: GoalRow = {
  goalId: "goal-1",
  entityType: "Character",
  entityId: "hero1",
  goalType: "Rank",
  status: "Active",
  notes: null,
  updatedAt: "2026-01-01T00:00:00Z",
}

function material(
  label: string,
  overrides: Partial<GoalMaterial> = {}
): GoalMaterial {
  return {
    id: upgradeIdSchema.parse(label.toLowerCase()),
    label,
    rarity: "Rare",
    crafted: false,
    need: 10,
    held: 4,
    missing: 6,
    takenAhead: 0,
    ...overrides,
  }
}

const bolts = material("Bolts", { takenAhead: 3 })
const plates = material("Plates", { need: 1200, held: 1200, missing: 0 })
const helm = material("Helm", { crafted: true, need: 2, held: 1, missing: 1 })

function renderDialog(state: GoalMaterialsState, sources = {}) {
  stateRef.current = state
  render(
    <GoalMaterialsDialog
      onOpenChange={onOpenChange}
      plan={plan}
      row={row}
      sources={sources}
    />
  )
}

const ready = (materials: GoalMaterial[], inPlan = true) =>
  ({ status: "ready", inPlan, materials }) as const

beforeEach(async () => {
  retry.mockReset()
  onOpenChange.mockReset()
  await seedGameCatalog({
    characters: [{ id: "hero1", name: "Hero One", faction: "Ultramarines" }],
  })
})

describe("GoalMaterialsDialog", () => {
  it("lists each base material with what the goal holds, needs and misses", async () => {
    renderDialog(ready([bolts, plates]))

    expect(
      await screen.findByRole("dialog", { name: "Materials for Hero One" })
    ).toBeInTheDocument()
    const group = screen.getByRole("region", { name: "Rare upgrades" })
    const [first, second] = within(group).getAllByRole("button")
    expect(first).toHaveTextContent("Bolts")
    expect(first).toHaveTextContent("4 / 10")
    expect(first).toHaveTextContent("6 missing")
    expect(first).toHaveTextContent(
      "3 more in stock, used by goals ranked ahead"
    )
    expect(second).toHaveTextContent("1,200 / 1,200")
    expect(second).toHaveTextContent("Ready")
    expect(screen.getByText("1 of 2 ready")).toBeInTheDocument()
    // Nothing crafted, so there is no Base / Crafted choice.
    expect(screen.queryByRole("radio", { name: "Crafted" })).toBeNull()
  })

  it("opens where to farm one material at a time", async () => {
    const user = userEvent.setup()
    renderDialog(ready([bolts, plates]))

    await user.click(screen.getByRole("button", { name: /Bolts/ }))
    expect(screen.getByText("Where to farm bolts")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Plates/ }))
    expect(screen.getByText("Where to farm plates")).toBeInTheDocument()
    expect(screen.queryByText("Where to farm bolts")).toBeNull()
    expect(screen.getByRole("button", { name: /Bolts/ })).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  it("hides ready materials on Missing only", async () => {
    const user = userEvent.setup()
    renderDialog(ready([bolts, plates]))

    await user.click(screen.getByRole("button", { name: "Missing only" }))
    expect(screen.queryByText("Plates")).toBeNull()
    expect(screen.getByText("Bolts")).toBeInTheDocument()
    expect(screen.getByText("1 of 2 ready")).toBeInTheDocument()
  })

  it("shows crafted upgrades apart, with nothing to farm", async () => {
    const user = userEvent.setup()
    renderDialog(ready([bolts, helm]))

    expect(
      screen.getByText(
        "Upgrades you have already crafted are taken off these amounts."
      )
    ).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Crafted" }))
    expect(screen.getByText("Helm")).toBeInTheDocument()
    expect(screen.queryByText("Bolts")).toBeNull()
    expect(screen.queryByRole("button", { name: /Helm/ })).toBeNull()
  })

  it("says a paused goal counts the whole stock", () => {
    renderDialog(ready([bolts], false))

    expect(
      screen.getByText(
        "This goal is paused, so your whole stock counts toward it."
      )
    ).toBeInTheDocument()
  })

  it("says when a goal ranked ahead covers everything", () => {
    renderDialog(ready([]), {
      metrics: new Map([
        [
          "goal-1",
          {
            progress: UNKNOWN_PROGRESS,
            remaining: {
              upgrades: [],
              shardId: null,
              shards: 0,
              mythicShards: 0,
              orbsByType: {},
              upgradeSlotsRemaining: 0,
              coveredByEarlierGoal: true,
            },
            blockers: { isBlocked: false, reasons: [] },
          },
        ],
      ]),
    })

    expect(
      screen.getByText(
        "A goal ranked ahead already covers everything this one needs."
      )
    ).toBeInTheDocument()
  })

  it("offers a retry when the plan can't be read", async () => {
    const user = userEvent.setup()
    renderDialog({ status: "error" })

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't work out this goal's materials."
    )
    await user.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it("closes from the footer", async () => {
    const user = userEvent.setup()
    renderDialog({ status: "loading" })

    const close = screen.getAllByRole("button", { name: "Close" }).at(-1)!
    await user.click(close)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
