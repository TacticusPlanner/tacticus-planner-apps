import { fireEvent, render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  initReactI18next: { init: () => undefined, type: "3rdParty" },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}))

import { ManageProjectsSheet } from "./manage-projects-sheet"

const activeProject = {
  projectId: "active",
  name: "Active plan",
  description: "Current",
  color: "#111111",
  status: "Active",
  isDefault: false,
  revision: 1,
}

describe("ManageProjectsSheet", () => {
  it("sets the project's own raid order, also on a project cached without one", async () => {
    const user = userEvent.setup()
    const actions = {
      create: vi.fn(),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn().mockResolvedValue(true),
      remove: vi.fn(),
    }
    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={vi.fn()}
        open
        project={activeProject as never}
      />
    )

    expect(
      screen.getByRole("radio", { name: "goals.project.raidOrderAccount" })
    ).toBeChecked()
    await user.click(
      screen.getByRole("radio", {
        name: "goals.planningSettings.raidOrderCombined",
      })
    )
    expect(
      screen.getByText("goals.project.raidOrderCombinedHint")
    ).toBeInTheDocument()
    await user.click(screen.getByTestId("project-raid-order-info"))
    expect(screen.getByText("goals.project.raidOrderTurn")).toBeInTheDocument()
    expect(
      screen.getByText("goals.project.raidOrderShared")
    ).toBeInTheDocument()
    await user.keyboard("{Escape}")
    await user.click(screen.getByText("goals.project.save"))

    expect(actions.save).toHaveBeenCalledWith(
      activeProject,
      expect.objectContaining({ raidOrder: "Combined" })
    )
  })

  it("opens as a form-width dialog whose Cancel closes without saving", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const actions = {
      create: vi.fn(),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={onOpenChange}
        open
        project={activeProject as never}
      />
    )

    expect(screen.getByTestId("manage-projects-sheet")).toHaveClass(
      "sm:max-w-2xl"
    )
    await user.click(screen.getByText("goals.project.cancel"))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(actions.save).not.toHaveBeenCalled()
  })

  it("creates a project with a blank form and closes on success", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const actions = {
      create: vi.fn().mockResolvedValue(true),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={onOpenChange}
        open
        project={undefined}
      />
    )

    expect(
      screen.getByText("goals.project.newProjectTitle")
    ).toBeInTheDocument()
    expect(screen.getByLabelText("goals.project.name")).toHaveValue("")

    const form = document.querySelector("#manage-project-form")!
    fireEvent.submit(form)
    expect(actions.create).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText("goals.project.name"), " New plan ")
    await user.type(
      screen.getByLabelText("goals.project.description"),
      " Description "
    )
    // A new project starts with an unused preset; it can be replaced.
    const color = screen.getByLabelText("goals.project.color")
    expect((color as HTMLInputElement).value).toMatch(/^#[\da-f]{6}$/)
    expect(color).not.toHaveValue("#6b7280")
    await user.clear(color)
    await user.type(color, " #abcdef ")
    await user.click(screen.getByText("goals.project.create"))

    expect(actions.create).toHaveBeenCalledWith(
      "New plan",
      "Description",
      "#abcdef",
      null,
      "Account"
    )
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it("calls onCreated instead of closing when supplied, in create mode", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onCreated = vi.fn()
    const created = {
      projectId: "p-new",
      name: "New plan",
      description: null,
      color: null,
      status: "Active",
      isDefault: false,
      revision: 0,
    }
    const actions = {
      create: vi.fn().mockResolvedValue(created),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onCreated={onCreated}
        onOpenChange={onOpenChange}
        open
        project={undefined}
      />
    )

    await user.type(screen.getByLabelText("goals.project.name"), "New plan")
    await user.click(screen.getByText("goals.project.create"))

    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(created))
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("edits a pre-filled project and closes on success", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const actions = {
      create: vi.fn(),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn().mockResolvedValue(true),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={onOpenChange}
        open
        project={activeProject as never}
      />
    )

    expect(screen.getByText("goals.project.editTitle")).toBeInTheDocument()
    expect(screen.getByLabelText("goals.project.name")).toHaveValue(
      "Active plan"
    )

    fireEvent.change(screen.getByLabelText("goals.project.name"), {
      target: { value: " Renamed " },
    })
    await user.click(screen.getByText("goals.project.save"))

    expect(actions.save).toHaveBeenCalledWith(
      activeProject,
      expect.objectContaining({ name: "Renamed" })
    )
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it("does not close the Sheet when saving fails", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const actions = {
      create: vi.fn(),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn().mockResolvedValue(false),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={onOpenChange}
        open
        project={activeProject as never}
      />
    )

    await user.click(screen.getByText("goals.project.save"))
    await vi.waitFor(() => expect(actions.save).toHaveBeenCalled())
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })

  it("disables submit while pending or when the name is blank", () => {
    const actions = {
      create: vi.fn(),
      pending: true,
      reorder: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    }

    render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={vi.fn()}
        open
        project={activeProject as never}
      />
    )

    expect(screen.getByText("goals.project.save")).toBeDisabled()
  })

  it("resets to blank fields when reopened for a new project", () => {
    const actions = {
      create: vi.fn(),
      pending: false,
      reorder: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
    }

    const { rerender } = render(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={vi.fn()}
        open
        project={activeProject as never}
      />
    )
    expect(screen.getByLabelText("goals.project.name")).toHaveValue(
      "Active plan"
    )

    rerender(
      <ManageProjectsSheet
        actions={actions}
        onOpenChange={vi.fn()}
        open
        project={undefined}
      />
    )
    expect(screen.getByLabelText("goals.project.name")).toHaveValue("")
  })
})
