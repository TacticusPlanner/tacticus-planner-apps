import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  initReactI18next: { init: () => undefined, type: "3rdParty" },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}))

import { ProjectList } from "./project-list"

const defaultProject = {
  projectId: "default",
  name: "Default plan",
  description: null,
  color: null,
  status: "Active" as const,
  isDefault: true,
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
}

const archivedProject = {
  ...defaultProject,
  projectId: "archived",
  name: "Archived plan",
  isDefault: false,
  status: "Archived" as const,
}

function actionsHarness(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    create: vi.fn(),
    pending: false,
    reorder: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    ...overrides,
  }
}

describe("ProjectList", () => {
  it("lists every project including archived ones", () => {
    render(
      <ProjectList
        actions={actionsHarness()}
        onEdit={vi.fn()}
        onSelect={vi.fn()}
        projects={[defaultProject, otherProject, archivedProject]}
      />
    )

    expect(screen.getByText("Default plan")).toBeInTheDocument()
    expect(screen.getByText("Other plan")).toBeInTheDocument()
    expect(screen.getByText("Archived plan")).toBeInTheDocument()
  })

  it("calls onSelect with the clicked row's project", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <ProjectList
        actions={actionsHarness()}
        onEdit={vi.fn()}
        onSelect={onSelect}
        projects={[defaultProject, otherProject]}
      />
    )

    await user.click(screen.getByText("Other plan"))
    expect(onSelect).toHaveBeenCalledWith(otherProject)
  })

  it("does not call onSelect when a row's action icon is activated", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onEdit = vi.fn()
    render(
      <ProjectList
        actions={actionsHarness()}
        onEdit={onEdit}
        onSelect={onSelect}
        projects={[otherProject]}
      />
    )

    await user.click(
      screen.getByTestId(`project-row-actions-${otherProject.projectId}`)
    )
    await user.click(
      screen.getByTestId(`project-row-edit-${otherProject.projectId}`)
    )
    expect(onEdit).toHaveBeenCalledWith(otherProject)
    expect(onSelect).not.toHaveBeenCalled()
  })

  describe("reordering", () => {
    const third = { ...otherProject, projectId: "third", name: "Third plan" }
    const fourth = { ...otherProject, projectId: "fourth", name: "Fourth plan" }

    it("gives every orderable project a grip and leaves the Default project fixed", () => {
      render(
        <ProjectList
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={vi.fn()}
          projects={[defaultProject, otherProject, third]}
          reorder={{ onReorder: vi.fn(), pending: false }}
        />
      )

      expect(
        screen.queryByTestId("project-row-drag-handle-default")
      ).not.toBeInTheDocument()
      expect(
        screen.getByTestId("project-row-drag-handle-other")
      ).toBeInTheDocument()
      expect(
        screen.getByTestId("project-row-drag-handle-third")
      ).toBeInTheDocument()
    })

    it("moves a project to the top from its menu", async () => {
      const user = userEvent.setup()
      const onReorder = vi.fn()
      render(
        <ProjectList
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={vi.fn()}
          projects={[defaultProject, otherProject, third, fourth]}
          reorder={{ onReorder, pending: false }}
        />
      )

      await user.click(screen.getByTestId("project-row-actions-fourth"))
      await user.click(screen.getByTestId("project-row-move-top-fourth"))

      expect(onReorder).toHaveBeenCalledWith(["fourth", "other", "third"])
    })

    it("offers only the moves a project has room for", async () => {
      const user = userEvent.setup()
      render(
        <ProjectList
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={vi.fn()}
          projects={[defaultProject, otherProject, third]}
          reorder={{ onReorder: vi.fn(), pending: false }}
        />
      )

      await user.click(screen.getByTestId("project-row-actions-other"))

      expect(
        screen.getByTestId("project-row-move-down-other")
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId("project-row-move-up-other")
      ).not.toBeInTheDocument()
      expect(
        screen.queryByTestId("project-row-move-top-other")
      ).not.toBeInTheDocument()
    })

    it("offers no reordering with a single orderable project", () => {
      render(
        <ProjectList
          actions={actionsHarness()}
          onEdit={vi.fn()}
          onSelect={vi.fn()}
          projects={[defaultProject, otherProject]}
          reorder={{ onReorder: vi.fn(), pending: false }}
        />
      )

      expect(
        screen.queryByTestId("project-row-drag-handle-other")
      ).not.toBeInTheDocument()
    })
  })
})
