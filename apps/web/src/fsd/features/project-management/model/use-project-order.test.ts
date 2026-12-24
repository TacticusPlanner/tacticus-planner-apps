// @vitest-environment jsdom
import { createElement } from "react"
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { toast } from "@workspace/ui/lib/toast"

import { projectQueries } from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import { ApiError } from "@/shared/api"
import { useProjectOrder } from "./use-project-order"

const { updateProjectOrderMock } = vi.hoisted(() => ({
  updateProjectOrderMock: vi.fn(),
}))

vi.mock("@azure/msal-react", () => ({ useIsAuthenticated: () => true }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}))
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))
vi.mock("@/entities/project", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/entities/project")>()
  return { ...actual, updateProjectOrder: updateProjectOrderMock }
})

const project = (projectId: string, isDefault = false): ProjectSummary => ({
  projectId,
  name: projectId,
  description: null,
  color: null,
  status: "Active",
  isDefault,
  goalIds: [],
  raidOrder: "Account",
  target: null,
  revision: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
})

const listKey = projectQueries.list().queryKey

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { gcTime: Infinity, retry: false },
      queries: { retry: false },
    },
  })
  queryClient.setQueryData(listKey, {
    projects: [project("default", true), project("a"), project("b")],
  })
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children)
  const { result } = renderHook(() => useProjectOrder(), { wrapper })
  const listedIds = () =>
    queryClient
      .getQueryData<{ projects: ProjectSummary[] }>(listKey)
      ?.projects.map((entry) => entry.projectId)
  return { queryClient, result, listedIds }
}

describe("useProjectOrder", () => {
  beforeEach(() => {
    updateProjectOrderMock.mockReset()
    vi.mocked(toast.error).mockReset()
  })

  it("shows the new order at once and keeps it once saved", async () => {
    let resolve!: (value: unknown) => void
    updateProjectOrderMock.mockReturnValue(
      new Promise((done) => {
        resolve = done
      })
    )
    const { result, listedIds } = setup()

    act(() => result.current.reorder(["b", "a"]))

    await waitFor(() => expect(listedIds()).toEqual(["default", "b", "a"]))
    expect(updateProjectOrderMock).toHaveBeenCalledWith({
      projectIds: ["b", "a"],
    })
    resolve({ projectIds: ["b", "a"] })
    await waitFor(() => expect(result.current.pending).toBe(false))
    expect(listedIds()).toEqual(["default", "b", "a"])
  })

  it("puts the previous order back when the save fails", async () => {
    updateProjectOrderMock.mockRejectedValue(new ApiError(500, "Boom"))
    const { result, listedIds } = setup()

    act(() => result.current.reorder(["b", "a"]))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Boom"))
    expect(listedIds()).toEqual(["default", "a", "b"])
  })

  it("refetches the list when the order is stale", async () => {
    updateProjectOrderMock.mockRejectedValue(
      new ApiError(409, "Stale", {
        issueCode: "projectOrderSetMismatch",
        current: { projectIds: ["a", "b", "c"] },
      })
    )
    const { queryClient, result } = setup()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    act(() => result.current.reorder(["b", "a"]))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("goals.project.orderStale")
    )
    expect(invalidate).toHaveBeenCalledWith({ queryKey: listKey })
  })
})
