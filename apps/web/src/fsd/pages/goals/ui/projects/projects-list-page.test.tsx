import { beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import { setTestAuth } from "@/test/auth"
import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"

vi.mock("@/shared/tour", () => ({
  useTourPageSteps: () => undefined,
}))

vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const listProjects = vi.fn()

type MockProjectSummary = {
  projectId: string
  isDefault: boolean
  [key: string]: unknown
}

vi.mock("@/entities/project", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/entities/project")>()
  return {
    ...actual,
    listProjects: (...args: unknown[]) => listProjects(...args),
    projectQueries: {
      all: () => ["projects"],
      list: () => ({
        queryKey: ["projects", "list"],
        queryFn: () => listProjects(),
      }),
    },
    // `useProjects` lives inside the mocked `@/entities/project` package and imports
    // `projectQueries` from its own barrel, so it doesn't see this factory's override above
    // (a Vitest self-reference quirk with `importOriginal`) - reimplemented here directly
    // against the mocked `listProjects`, mirroring `use-projects.ts`'s real shape.
    useProjects: () => {
      const isAuthenticated = useIsAuthenticated()
      const query = useQuery({
        queryKey: ["projects", "list"],
        queryFn: () => listProjects(),
        enabled: isAuthenticated,
      })
      const projects =
        (query.data as { projects: MockProjectSummary[] } | undefined)
          ?.projects ?? []
      const defaultProject = projects.find((project) => project.isDefault)
      return {
        fetchState: query.isError
          ? { status: "error" as const, message: "error" }
          : query.data !== undefined
            ? { status: "success" as const, projects }
            : { status: "idle" as const },
        projects,
        defaultProjectId: defaultProject?.projectId,
        loading: isAuthenticated && query.isPending,
        retry: () => {
          void query.refetch()
        },
      }
    },
  }
})

vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  goalQueries: {
    all: () => ["goals"],
    list: () => ({
      queryKey: ["goals", "list"],
      queryFn: () => Promise.resolve({ goals: [] }),
    }),
  },
}))

vi.mock("@/shared/api", () => ({ ApiError: class ApiError extends Error {} }))

import { ProjectsListPage } from "./projects-list-page"
import { CreateGoalLauncherProvider } from "@/features/goal-planning"

const onLaunch = vi.fn()

function ScopedGoalsProbe() {
  return <div data-testid="landed-on-goals">{useLocation().search}</div>
}

function renderPage() {
  return render(
    <CreateGoalLauncherProvider onLaunch={onLaunch}>
      <MemoryRouter initialEntries={["/plan/projects"]}>
        <Routes>
          <Route path="/plan/projects" element={<ProjectsListPage />} />
          <Route path="/plan/goals" element={<ScopedGoalsProbe />} />
        </Routes>
      </MemoryRouter>
    </CreateGoalLauncherProvider>
  )
}

function project(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    projectId: "proj-1",
    name: "Project A",
    description: null,
    color: null,
    status: "Active",
    isDefault: true,
    goalIds: [],
    revision: 0,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  }
}

describe("ProjectsListPage", () => {
  beforeEach(() => {
    setTestAuth({ authenticated: true })
    listProjects.mockReset()
    onLaunch.mockReset()
  })

  it("shows only the Create project button when there are no projects yet", async () => {
    listProjects.mockResolvedValue({ projects: [] })
    renderPage()

    expect(await screen.findByTestId("projects-page-empty")).toBeInTheDocument()
    expect(screen.getByTestId("projects-new-project")).toBeInTheDocument()
    expect(screen.queryByTestId("project-list")).not.toBeInTheDocument()
  })

  it("explains what a project is, on arrival and not behind an interaction", async () => {
    // project-management: the explanation must be readable without hovering, focusing, or opening
    // anything — so it is plain page copy, not a tooltip, popover, or collapsed section.
    listProjects.mockResolvedValue({ projects: [project()] })
    renderPage()

    const intro = await screen.findByTestId("projects-page-intro")
    expect(intro).toBeVisible()
    expect(intro).toHaveTextContent(
      "A project is a named selection of your goals. Keep several to group different things — a roster push, an event, a long-term build — and browse each on its own. Priority is one order for all goals, managed on the Goals page."
    )

    // It sits inside no tooltip/popover wrapper or collapsed <details>.
    expect(intro.closest("[role='tooltip']")).toBeNull()
    expect(intro.closest("[data-slot='popover-content']")).toBeNull()
    expect(intro.closest("details")).toBeNull()
    expect(intro.closest("[hidden]")).toBeNull()
  })

  it("shows the intro and placeholder rows while the projects load, not the empty state", async () => {
    listProjects.mockReturnValue(new Promise(() => {}))
    renderPage()

    expect(
      await screen.findByTestId("projects-page-loading")
    ).toBeInTheDocument()
    expect(screen.getByTestId("projects-page-intro")).toBeVisible()
    expect(screen.queryByTestId("projects-page-empty")).not.toBeInTheDocument()
  })

  it("keeps the dashboard explanation out of the empty state, which carries its own wording", async () => {
    // An unconditional lead paragraph would state the explanation twice on an empty dashboard, whose
    // own copy already answers the same question (task 3.1/3.3).
    listProjects.mockResolvedValue({ projects: [] })
    renderPage()

    expect(await screen.findByTestId("projects-page-empty")).toHaveTextContent(
      "A project is a named selection of your goals. Create one to group a roster push, an event, or a long-term build and browse it separately from the rest."
    )
    expect(screen.queryByTestId("projects-page-intro")).not.toBeInTheDocument()
  })

  it("lists the Default project first with a Default label, and no Current plan section or control", async () => {
    const custom = project({
      projectId: "proj-custom",
      name: "Custom plan",
      isDefault: false,
    })
    listProjects.mockResolvedValue({ projects: [custom, project()] })
    renderPage()

    await screen.findByText("Project A")
    const rows = screen.getAllByTestId(/^project-row-proj-/)
    expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual([
      expect.stringContaining("proj-1"),
      expect.stringContaining("proj-custom"),
    ])
    expect(screen.getByText("Default")).toBeInTheDocument()
    expect(screen.queryByText("goals.project.currentPlan")).toBeNull()
    expect(screen.queryByText("goals.project.makeCurrent")).toBeNull()
  })

  it("reorders in a mode of its own: compact drag cards, the Default fixed first, archived hidden", async () => {
    const user = userEvent.setup()
    listProjects.mockResolvedValue({
      projects: [
        project(),
        project({ projectId: "proj-b", name: "Project B", isDefault: false }),
        project({ projectId: "proj-c", name: "Project C", isDefault: false }),
        project({
          projectId: "proj-old",
          name: "Old plan",
          isDefault: false,
          status: "Archived",
        }),
      ],
    })
    renderPage()

    await user.click(await screen.findByTestId("projects-reorder-toggle"))

    expect(screen.getByTestId("project-reorder-list")).toBeInTheDocument()
    expect(screen.queryByTestId("project-list")).not.toBeInTheDocument()
    expect(
      screen.getByTestId("project-reorder-fixed-proj-1")
    ).toBeInTheDocument()
    expect(
      screen.getByTestId("project-reorder-card-proj-b")
    ).toBeInTheDocument()
    expect(
      screen.getByTestId("project-reorder-card-proj-c")
    ).toBeInTheDocument()
    expect(screen.queryByText("Old plan")).not.toBeInTheDocument()

    await user.click(screen.getByTestId("projects-reorder-toggle"))

    // The live list and the archived one are back.
    expect(screen.getAllByTestId("project-list")).toHaveLength(2)
    expect(screen.queryByTestId("project-reorder-list")).not.toBeInTheDocument()
  })

  it("keeps Reorder disabled until two projects besides the Default can be ordered", async () => {
    listProjects.mockResolvedValue({
      projects: [
        project(),
        project({ projectId: "proj-b", name: "Project B", isDefault: false }),
      ],
    })
    renderPage()

    expect(await screen.findByText("Project B")).toBeInTheDocument()
    expect(screen.getByTestId("projects-reorder-toggle")).toBeDisabled()
  })

  it("lists every project, including archived ones, with no page heading", async () => {
    const projectA = project()
    const archived = project({
      projectId: "proj-archived",
      name: "Old plan",
      isDefault: false,
      status: "Archived",
    })
    listProjects.mockResolvedValue({ projects: [projectA, archived] })
    renderPage()

    expect(await screen.findByText("Project A")).toBeInTheDocument()
    expect(screen.getByText("Old plan")).toBeInTheDocument()
    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  })

  it("opens a blank Sheet from the Create project button and a pre-filled Sheet from a row's Edit icon", async () => {
    const projectA = project()
    listProjects.mockResolvedValue({ projects: [projectA] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByText("Project A")
    await user.click(screen.getByTestId("projects-new-project"))
    expect(
      await screen.findByRole("heading", { name: "Create project" })
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Name")).toHaveValue("")
    await user.keyboard("{Escape}")

    await user.click(
      screen.getByTestId(`project-row-actions-${projectA.projectId}`)
    )
    await user.click(
      screen.getByTestId(`project-row-edit-${projectA.projectId}`)
    )
    expect(
      await screen.findByRole("heading", { name: "Edit project" })
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Name")).toHaveValue("Project A")
  })

  it("opens the project on the Goals page when a row is clicked outside its icons", async () => {
    const projectA = project()
    listProjects.mockResolvedValue({ projects: [projectA] })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByText("Project A"))
    expect(await screen.findByTestId("landed-on-goals")).toHaveTextContent(
      "?project=proj-1"
    )
  })

  it("opens Manage goals for the clicked row's project without leaving the page", async () => {
    const projectA = project()
    const projectB = project({
      projectId: "proj-2",
      name: "Project B",
      isDefault: false,
    })
    listProjects.mockResolvedValue({ projects: [projectA, projectB] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByText("Project B")
    await user.click(screen.getByTestId("project-row-actions-proj-2"))
    await user.click(screen.getByTestId("project-row-manage-goals-proj-2"))

    const sheet = await screen.findByTestId("add-goals-to-project-sheet")
    expect(sheet).toBeInTheDocument()
    expect(screen.getByTestId("projects-page")).toBeInTheDocument()
    expect(screen.queryByTestId("landed-on-goals")).not.toBeInTheDocument()

    await user.click(screen.getByTestId("add-goals-create-new"))
    expect(onLaunch).toHaveBeenCalledWith({ projectIds: ["proj-2"] })
  })

  it("launches goal creation preselecting the row's project from its menu", async () => {
    const projectB = project({
      projectId: "proj-2",
      name: "Project B",
      isDefault: false,
    })
    listProjects.mockResolvedValue({ projects: [project(), projectB] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByText("Project B")
    await user.click(screen.getByTestId("project-row-actions-proj-2"))
    await user.click(screen.getByTestId("project-row-create-goal-proj-2"))

    expect(onLaunch).toHaveBeenCalledWith({ projectIds: ["proj-2"] })
    expect(screen.getByTestId("projects-page")).toBeInTheDocument()
  })

  it("does not navigate when a row's action icon is clicked", async () => {
    const projectA = project()
    listProjects.mockResolvedValue({ projects: [projectA] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByText("Project A")
    await user.click(
      screen.getByTestId(`project-row-actions-${projectA.projectId}`)
    )
    await user.click(
      screen.getByTestId(`project-row-edit-${projectA.projectId}`)
    )
    expect(screen.queryByTestId("landed-on-goals")).not.toBeInTheDocument()
    expect(screen.getByTestId("projects-page")).toBeInTheDocument()
  })
})
