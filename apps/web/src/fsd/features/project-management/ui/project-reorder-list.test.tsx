import { describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, waitFor } from "@/test/render"

import { ProjectReorderList } from "./project-reorder-list"

const base = {
  description: null,
  color: null,
  status: "Active" as const,
  goalIds: [] as string[],
  target: null,
  revision: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}
const projects = [
  {
    ...base,
    projectId: "default",
    name: "Default plan",
    isDefault: true,
    raidOrder: "Account" as const,
  },
  {
    ...base,
    projectId: "b",
    name: "Raids",
    isDefault: false,
    raidOrder: "Account" as const,
  },
  {
    ...base,
    projectId: "c",
    name: "Arena",
    isDefault: false,
    raidOrder: "Account" as const,
  },
  {
    ...base,
    projectId: "old",
    name: "Old plan",
    isDefault: false,
    raidOrder: "Account" as const,
    status: "Archived" as const,
  },
]

async function renderList() {
  const i18n = await createTestI18n()
  render(
    <ProjectReorderList
      onReorder={vi.fn()}
      pending={false}
      projects={projects}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

describe("ProjectReorderList", () => {
  it("lists the Default project first and fixed, then every orderable project, and no archived one", async () => {
    await renderList()

    const list = screen.getByTestId("project-reorder-list")
    expect(list).toHaveTextContent(/Default plan.*Raids.*Arena/)
    expect(
      screen.queryByTestId("project-reorder-card-default")
    ).not.toBeInTheDocument()
    expect(screen.queryByText("Old plan")).not.toBeInTheDocument()
  })

  it("makes the whole card the drag surface, named by the project", async () => {
    await renderList()

    const card = screen.getByRole("button", { name: "Raids" })
    expect(card).toBe(screen.getByTestId("project-reorder-card-b"))
    card.focus()
    fireEvent.keyDown(card, { key: " ", code: "Space" })

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Picked up Raids. It is at position 1 of 2."
      )
    )
  })
})
