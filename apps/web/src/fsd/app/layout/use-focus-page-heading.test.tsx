import { act, render } from "@testing-library/react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"

import { IN_PAGE_NAVIGATION } from "@/shared/lib"

import { useScrollResetOnNavigate } from "./use-focus-page-heading"

function Probe() {
  useScrollResetOnNavigate()
  return null
}

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: "*", element: <Probe /> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return router
}

describe("useScrollResetOnNavigate (LE audit 4, E2)", () => {
  afterEach(() => vi.restoreAllMocks())

  it("scrolls to the top when a link opens another page", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    const router = renderAt("/home")
    expect(scrollTo).not.toHaveBeenCalled()
    await act(() => router.navigate("/legendary-events/astarLysander"))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it("keeps the scroll on a replaced path (a tab switch) and on a query change", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    const router = renderAt("/legendary-events/astarLysander/teams")
    await act(() =>
      router.navigate("/legendary-events/astarLysander/plan", {
        replace: true,
      })
    )
    await act(() => router.navigate("/legendary-events/astarLysander/plan?x=1"))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("keeps the scroll on a pushed in-page tab switch (Survival, Guild settings)", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    const router = renderAt("/survival/team")
    await act(() =>
      router.navigate("/survival/rewards", { state: IN_PAGE_NAVIGATION })
    )
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
