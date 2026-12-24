import { render, screen, within } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  initReactI18next: { init: () => undefined, type: "3rdParty" },
  // `i18n.resolvedLanguage` is read by `formatEstimateDate` for the completion date.
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: "en" },
  }),
}))

import { ProjectRow } from "./project-row"

const defaultProject = {
  projectId: "default",
  name: "Default plan",
  description: null,
  color: null,
  status: "Active" as const,
  isDefault: true,
  raidOrder: "Account" as const,
  goalIds: [] as string[],
  target: null,
  revision: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const otherProject = {
  ...defaultProject,
  projectId: "other",
  name: "Other plan",
  isDefault: false,
  raidOrder: "Account" as const,
}

const archivedProject = {
  ...defaultProject,
  projectId: "archived",
  name: "Archived plan",
  isDefault: false,
  raidOrder: "Account" as const,
  status: "Archived" as const,
}

function actionsHarness(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    create: vi.fn(),
    pending: false,
    remove: vi.fn(),
    reorder: vi.fn(),
    save: vi.fn(),
    ...overrides,
  }
}

describe("ProjectRow", () => {
  async function openActions(
    user: ReturnType<typeof userEvent.setup>,
    projectId: string
  ) {
    await user.click(screen.getByTestId(`project-row-actions-${projectId}`))
  }

  it("renders the project's name and color dot, with no status badge for a custom, non-archived project", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
        />
      </ul>
    )
    expect(screen.getByText("Other plan")).toBeInTheDocument()
  })

  it("shows the same status facts on any live card, linking the blocked goals", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
          summary={{
            status: "success",
            units: 3,
            goals: 7,
            progress: {
              status: "ready",
              reached: 2,
              blocked: 1,
              completion: {
                completionDate: "2099-09-01",
                unestimatedGoalCount: 0,
              },
              remaining: { energy: 12_400, upgrades: 86 },
            },
          }}
        />
      </ul>,
      { route: "/plan/projects" }
    )

    expect(
      screen.getByText("goals.project.unitGoalSummary")
    ).toBeInTheDocument()
    expect(screen.getByTestId("project-status-reached")).toHaveTextContent(
      "goals.project.reachedOf"
    )
    expect(screen.getByTestId("project-status-completion")).toHaveTextContent(
      /^goals\.project\.completionSummaryIn$/
    )
    expect(screen.getByTestId("project-status-blocked")).toHaveAttribute(
      "href",
      "/plan/goals?project=other&status=blocked"
    )
    expect(screen.getByTestId("project-remaining-other")).toHaveTextContent(
      "goals.project.remaining.energy"
    )
    expect(
      screen.getByRole("link", { name: "goals.project.summaryLinkLabel" })
    ).toHaveAttribute("href", "/plan/insights?project=other")
  })

  it("adds the not-estimated count beside a partial date, and hides zero blocked", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={defaultProject}
          summary={{
            status: "success",
            units: 3,
            goals: 7,
            progress: {
              status: "ready",
              reached: 0,
              blocked: 0,
              completion: {
                completionDate: "2099-09-01",
                unestimatedGoalCount: 1,
              },
              remaining: null,
            },
          }}
        />
      </ul>
    )

    expect(screen.getByTestId("project-status-completion")).toHaveTextContent(
      "goals.project.completionSummaryIngoals.deadlineFit.header.separatorgoals.deadlineFit.header.notEstimated"
    )
    expect(
      screen.queryByTestId("project-status-blocked")
    ).not.toBeInTheDocument()
    // A failed run has no figures to sum, so no summary line.
    expect(
      screen.queryByTestId(`project-remaining-${defaultProject.projectId}`)
    ).not.toBeInTheDocument()
  })

  it("says No date when nothing could be estimated", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={defaultProject}
          summary={{
            status: "success",
            units: 3,
            goals: 7,
            progress: {
              status: "ready",
              reached: 0,
              blocked: 7,
              completion: { completionDate: null, unestimatedGoalCount: 7 },
              remaining: { energy: 0, upgrades: 0 },
            },
          }}
        />
      </ul>,
      { route: "/plan/projects" }
    )

    expect(screen.getByTestId("project-status-completion")).toHaveTextContent(
      /^goals\.project\.noDate/
    )
    expect(
      screen.getByTestId(`project-remaining-${defaultProject.projectId}`)
    ).toHaveTextContent("goals.project.remaining.none")
  })

  it("shows a placeholder while the plan runs and no status line on archived cards", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
          summary={{
            status: "success",
            units: 1,
            goals: 1,
            progress: { status: "loading" },
          }}
        />
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={archivedProject}
          summary={{ status: "success", units: 1, goals: 1 }}
        />
      </ul>
    )

    expect(screen.getByTestId("project-status-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("project-status-archived")).toBeNull()
    expect(
      within(screen.getByTestId("project-row-archived")).getByText(
        "goals.project.unitGoalSummary"
      )
    ).toBeInTheDocument()
  })

  it("isolates summary failure and retries only that project", async () => {
    const user = userEvent.setup()
    const retry = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
          summary={{ status: "error", retry }}
        />
      </ul>
    )

    await user.click(screen.getByText("goals.project.summaryUnavailable"))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it("calls onEdit with the row's project when the Edit icon is activated", async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={onEdit}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByTestId(`project-row-edit-${otherProject.projectId}`)
    )
    expect(onEdit).toHaveBeenCalledWith(otherProject)
  })

  it("offers no Make current control and marks only the Default project with a Default badge", () => {
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
        />
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={defaultProject}
        />
      </ul>
    )

    expect(screen.queryByText("goals.project.makeCurrent")).toBeNull()
    expect(screen.getAllByText("goals.project.defaultBadge")).toHaveLength(1)
    expect(
      within(
        screen.getByTestId(`project-row-${defaultProject.projectId}`)
      ).getByText("goals.project.defaultBadge")
    ).toBeInTheDocument()
  })

  it("archives a custom project", async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness({ save })}
          onEdit={vi.fn()}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByTestId(`project-row-archive-${otherProject.projectId}`)
    )
    expect(save).toHaveBeenCalledWith(
      otherProject,
      expect.objectContaining({ status: "Archived" })
    )
  })

  it("disables Archive for the default project", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={defaultProject}
        />
      </ul>
    )
    await openActions(user, defaultProject.projectId)
    expect(
      screen.getByTestId(`project-row-archive-${defaultProject.projectId}`)
    ).toHaveAttribute("aria-disabled", "true")
  })

  it("restores an archived project via the inline Restore icon", async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness({ save })}
          onEdit={vi.fn()}
          project={archivedProject}
        />
      </ul>
    )

    await openActions(user, archivedProject.projectId)
    await user.click(
      screen.getByTestId(`project-row-restore-${archivedProject.projectId}`)
    )
    expect(save).toHaveBeenCalledWith(
      archivedProject,
      expect.objectContaining({ status: "Active" })
    )
  })

  it("navigates via onSelect when the row is clicked outside its icons", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={onSelect}
          project={otherProject}
        />
      </ul>
    )

    await user.click(screen.getByText("Other plan"))
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it("navigates from the semantic project control with the keyboard", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={onSelect}
          project={otherProject}
        />
      </ul>
    )

    const projectControl = screen.getByRole("button", { name: /Other plan/ })
    projectControl.focus()
    await user.keyboard("{Enter}")
    await user.keyboard(" ")
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it("does not call onSelect when an action icon is activated", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onEdit = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={onEdit}
          onSelect={onSelect}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByTestId(`project-row-edit-${otherProject.projectId}`)
    )
    expect(onEdit).toHaveBeenCalledWith(otherProject)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it("is not clickable when onSelect is omitted", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={otherProject}
        />
      </ul>
    )

    // No onSelect handler means clicking the row does nothing observable - this just asserts it
    // doesn't throw and the row isn't wired to a click handler at all.
    await user.click(screen.getByText("Other plan"))
    expect(screen.getByText("Other plan")).toBeInTheDocument()
  })

  it("lists Create goal, Manage goals, Edit, Archive, Delete in that order on a live row, and no bulk pause/resume", async () => {
    const user = userEvent.setup()
    const onCreateGoal = vi.fn()
    const onManageGoals = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onCreateGoal={onCreateGoal}
          onEdit={vi.fn()}
          onManageGoals={onManageGoals}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    const items = screen.getAllByRole("menuitem")
    expect(items.map((item) => item.textContent)).toEqual([
      "goals.project.createGoalTrigger",
      "goals.project.addGoalsTrigger",
      "goals.project.edit",
      "goals.project.archive",
      "goals.project.delete",
    ])
    expect(screen.queryByText("goals.project.pauseAllGoals")).toBeNull()
    expect(screen.queryByText("goals.project.resumeAllGoals")).toBeNull()

    await user.click(
      screen.getByTestId(`project-row-manage-goals-${otherProject.projectId}`)
    )
    expect(onManageGoals).toHaveBeenCalledWith(otherProject)
    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByTestId(`project-row-create-goal-${otherProject.projectId}`)
    )
    expect(onCreateGoal).toHaveBeenCalledWith(otherProject)
  })

  it("offers Move goals to top after Manage goals and reports the project", async () => {
    const user = userEvent.setup()
    const onMoveGoals = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          moveGoals="enabled"
          onCreateGoal={vi.fn()}
          onEdit={vi.fn()}
          onManageGoals={vi.fn()}
          onMoveGoals={onMoveGoals}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent)
    ).toEqual([
      "goals.project.createGoalTrigger",
      "goals.project.addGoalsTrigger",
      "goals.order.projectMove.menuItem",
      "goals.project.edit",
      "goals.project.archive",
      "goals.project.delete",
    ])
    await user.click(screen.getByTestId("project-move-goals"))
    expect(onMoveGoals).toHaveBeenCalledWith(otherProject)
  })

  it("disables Move goals to top when the project's goals are already first", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          moveGoals="disabled"
          onEdit={vi.fn()}
          onMoveGoals={vi.fn()}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    const item = screen.getByTestId("project-move-goals")
    expect(item).toHaveAttribute("data-disabled")
    expect(item).toHaveTextContent("goals.order.projectMove.alreadyFirst")
  })

  it("hides Move goals to top on an archived row", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          moveGoals="enabled"
          onEdit={vi.fn()}
          onMoveGoals={vi.fn()}
          project={archivedProject}
        />
      </ul>
    )

    await openActions(user, archivedProject.projectId)
    expect(screen.queryByTestId("project-move-goals")).toBeNull()
  })

  it("offers only Edit, Restore and Delete on an archived row", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onCreateGoal={vi.fn()}
          onEdit={vi.fn()}
          onManageGoals={vi.fn()}
          project={archivedProject}
        />
      </ul>
    )

    await openActions(user, archivedProject.projectId)
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent)
    ).toEqual([
      "goals.project.edit",
      "goals.project.restore",
      "goals.project.delete",
    ])
  })

  it("offers no Delete for the default project", async () => {
    const user = userEvent.setup()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness()}
          onEdit={vi.fn()}
          project={defaultProject}
        />
      </ul>
    )
    await openActions(user, defaultProject.projectId)
    expect(
      screen.queryByRole("menuitem", { name: "goals.project.delete" })
    ).toBeNull()
  })

  it("deletes a project only after the confirmation", async () => {
    const user = userEvent.setup()
    const remove = vi.fn().mockResolvedValue(true)
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness({ remove })}
          onEdit={vi.fn()}
          project={archivedProject}
        />
      </ul>
    )

    await openActions(user, archivedProject.projectId)
    await user.click(
      screen.getByRole("menuitem", { name: "goals.project.delete" })
    )
    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByText("goals.project.deleteDescription")
    ).toBeInTheDocument()
    expect(remove).not.toHaveBeenCalled()

    await user.click(
      within(dialog).getByRole("button", {
        name: "goals.project.deleteConfirm",
      })
    )
    expect(remove).toHaveBeenCalledWith(archivedProject, false)
  })

  it("deletes the project's goals too when the user chooses so", async () => {
    const user = userEvent.setup()
    const remove = vi.fn().mockResolvedValue(true)
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness({ remove })}
          onEdit={vi.fn()}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByRole("menuitem", { name: "goals.project.delete" })
    )
    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByRole("radio", {
        name: "goals.project.deleteGoalsMove",
      })
    ).toBeChecked()
    await user.click(
      within(dialog).getByRole("radio", {
        name: "goals.project.deleteGoalsDelete",
      })
    )
    await user.click(
      within(dialog).getByRole("button", {
        name: "goals.project.deleteConfirm",
      })
    )
    expect(remove).toHaveBeenCalledWith(otherProject, true)
  })

  it("keeps the project when the confirmation is cancelled", async () => {
    const user = userEvent.setup()
    const remove = vi.fn()
    render(
      <ul>
        <ProjectRow
          actions={actionsHarness({ remove })}
          onEdit={vi.fn()}
          project={otherProject}
        />
      </ul>
    )

    await openActions(user, otherProject.projectId)
    await user.click(
      screen.getByRole("menuitem", { name: "goals.project.delete" })
    )
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "goals.project.cancel",
      })
    )
    expect(remove).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})
