import { describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { render, screen } from "@/test/render"

import type { GoalRow } from "@/features/goal-planning"
import { GoalsBulkActions } from "./goals-bulk-actions"

const row = (goalId: string, status: GoalRow["status"]): GoalRow => ({
  goalId,
  entityType: "Character",
  entityId: "hero1",
  goalType: "Rank",
  status,
  notes: null,
  updatedAt: "2026-01-01T00:00:00Z",
})

function setup(
  selectedRows: GoalRow[],
  extra: {
    reached?: Record<string, boolean>
    pending?: string[]
    compact?: boolean
    doneList?: boolean
  } = {}
) {
  const handlers = {
    onPause: vi.fn(),
    onResume: vi.fn(),
    onMarkDone: vi.fn(),
    onReopen: vi.fn(),
    onAddToProject: vi.fn(),
    onDelete: vi.fn(),
  }
  render(
    <GoalsBulkActions
      {...handlers}
      compact={extra.compact}
      doneList={extra.doneList}
      pendingIds={new Set(extra.pending)}
      reachedByGoalId={new Map(Object.entries(extra.reached ?? {}))}
      selectedRows={selectedRows}
    />
  )
  return handlers
}

describe("GoalsBulkActions", () => {
  it("disables every action with no count when nothing is selected", () => {
    setup([])
    for (const [key, label] of [
      ["pause", "Pause"],
      ["resume", "Resume"],
      ["markDone", "Mark done"],
      ["addToProject", "Add to project"],
      ["delete", "Delete"],
    ] satisfies [string, string][]) {
      const button = screen.getByTestId(`goals-bulk-${key}`)
      expect(button).toBeDisabled()
      expect(button).toHaveTextContent(label)
      expect(button).not.toHaveTextContent("(")
    }
  })

  it("enables Resume with the paused count and leaves Pause disabled for two Paused goals", () => {
    setup([row("a", "Paused"), row("b", "Paused")])
    // The count is a badge after the label, and the accessible name says it in words.
    expect(screen.getByTestId("goals-bulk-resume")).toHaveTextContent("Resume2")
    expect(screen.getByTestId("goals-bulk-resume")).toHaveAccessibleName(
      "Resume, 2 selected"
    )
    expect(screen.getByTestId("goals-bulk-resume")).toBeEnabled()
    expect(screen.getByTestId("goals-bulk-pause")).toBeDisabled()
    expect(screen.getByTestId("goals-bulk-delete")).toHaveTextContent("Delete2")
  })

  it("keeps the count badges on the icon-only compact buttons", () => {
    setup([row("a", "Paused"), row("b", "Paused")], { compact: true })
    const resume = screen.getByTestId("goals-bulk-resume")
    // No text label, just the icon and the count badge on its corner.
    expect(resume).toHaveTextContent(/^2$/)
    expect(resume).toHaveAccessibleName("Resume, 2 selected")
    expect(screen.getByTestId("goals-bulk-delete")).toHaveTextContent(/^2$/)
    // A disabled action has nothing to count.
    expect(screen.getByTestId("goals-bulk-pause")).toHaveTextContent(/^$/)
  })

  it("pauses only Active, non-reached, non-pending goals of a mixed selection", async () => {
    const user = userEvent.setup()
    const handlers = setup(
      [
        row("active-1", "Active"),
        row("active-2", "Active"),
        row("active-reached", "Active"),
        row("active-busy", "Active"),
        row("paused", "Paused"),
      ],
      { reached: { "active-reached": true }, pending: ["active-busy"] }
    )

    await user.click(screen.getByTestId("goals-bulk-pause"))

    expect(handlers.onPause).toHaveBeenCalledExactlyOnceWith([
      { goalId: "active-1", previousStatus: "Active" },
      { goalId: "active-2", previousStatus: "Active" },
    ])
  })

  it("marks done only the reached goals that are still open and not in flight", async () => {
    const user = userEvent.setup()
    const handlers = setup(
      [
        row("unreached", "Active"),
        row("reached", "Active"),
        row("reached-paused", "Paused"),
        row("reached-busy", "Active"),
      ],
      {
        reached: {
          reached: true,
          "reached-paused": true,
          "reached-busy": true,
        },
        pending: ["reached-busy"],
      }
    )

    await user.click(
      screen.getByRole("button", { name: "Mark done, 2 selected" })
    )

    expect(handlers.onMarkDone).toHaveBeenCalledExactlyOnceWith([
      { goalId: "reached", previousStatus: "Active" },
      { goalId: "reached-paused", previousStatus: "Paused" },
    ])
  })

  it("disables Mark done when no selected goal is reached", () => {
    setup([row("a", "Active")])
    expect(screen.getByRole("button", { name: "Mark done" })).toBeDisabled()
  })

  it("offers Reopen in place of Pause, Resume and Mark done on the Done list", async () => {
    const user = userEvent.setup()
    const handlers = setup(
      [row("done", "Completed"), row("done-busy", "Completed")],
      {
        doneList: true,
        reached: { done: true, "done-busy": true },
        pending: ["done-busy"],
      }
    )

    expect(
      screen.getAllByRole("button").map((button) => button.dataset.testid)
    ).toEqual([
      "goals-bulk-reopen",
      "goals-bulk-addToProject",
      "goals-bulk-delete",
    ])
    await user.click(screen.getByRole("button", { name: "Reopen, 1 selected" }))

    expect(handlers.onReopen).toHaveBeenCalledExactlyOnceWith(["done"])
  })

  describe("while scoped to a project", () => {
    const removal = (available = true) => ({
      project: { projectId: "p1", name: "Proj" } as never,
      available,
      request: vi.fn(),
    })
    const member = (goalId: string, projectIds?: string[]): GoalRow => ({
      ...row(goalId, "Active"),
      ...(projectIds
        ? { projects: projectIds.map((projectId) => ({ projectId })) as never }
        : {}),
    })

    it("is absent when the page is not scoped", () => {
      setup([row("a", "Active")])
      expect(screen.queryByTestId("goals-bulk-removeFromProject")).toBeNull()
    })

    it("counts and acts on the selected goals whose memberships are known", async () => {
      const onRemoveFromProject = vi.fn()
      const rows = [member("a", ["p1"]), member("b", ["p1", "p2"]), member("c")]
      render(
        <GoalsBulkActions
          onAddToProject={vi.fn()}
          onDelete={vi.fn()}
          onMarkDone={vi.fn()}
          onReopen={vi.fn()}
          onPause={vi.fn()}
          onRemoveFromProject={onRemoveFromProject}
          onResume={vi.fn()}
          pendingIds={new Set()}
          projectRemoval={removal()}
          selectedRows={rows}
        />
      )
      const button = screen.getByTestId("goals-bulk-removeFromProject")
      expect(button).toHaveTextContent("Remove from project2")
      await userEvent.setup().click(button)
      expect(onRemoveFromProject).toHaveBeenCalledWith([rows[0], rows[1]])
    })

    it("is disabled while the destinations are not loaded", () => {
      render(
        <GoalsBulkActions
          onAddToProject={vi.fn()}
          onDelete={vi.fn()}
          onMarkDone={vi.fn()}
          onReopen={vi.fn()}
          onPause={vi.fn()}
          onRemoveFromProject={vi.fn()}
          onResume={vi.fn()}
          pendingIds={new Set()}
          projectRemoval={removal(false)}
          selectedRows={[member("a", ["p1"])]}
        />
      )
      expect(screen.getByTestId("goals-bulk-removeFromProject")).toBeDisabled()
    })
  })
})
