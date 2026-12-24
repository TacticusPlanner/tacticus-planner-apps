import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"

import { LegendaryEventPlanEntry } from "./legendary-event-plan-entry"
import { hasEventPlan } from "../../model/legendary-event/legendary-event-plan-entry.model"

const projectsState = vi.hoisted(() => ({ value: { status: "loading" } }))

vi.mock("@/features/project-management", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/project-management")>()
  return {
    ...actual,
    useEventProjects: () => projectsState.value,
  }
})

const TWO_PER_LANE = (["alpha", "beta", "gamma"] as const).flatMap((laneId) => [
  { laneId },
  { laneId },
])

describe("hasEventPlan", () => {
  it("needs a linked project and at least two teams in every lane", () => {
    expect(hasEventPlan(TWO_PER_LANE, 1)).toBe(true)
    expect(hasEventPlan(TWO_PER_LANE, 0)).toBe(false)
    expect(hasEventPlan(TWO_PER_LANE.slice(1), 1)).toBe(false)
    expect(hasEventPlan(undefined, 1)).toBe(false)
    expect(hasEventPlan(TWO_PER_LANE, undefined)).toBe(false)
  })
})

describe("LegendaryEventPlanEntry", () => {
  beforeEach(() => {
    projectsState.value = { status: "loading" }
  })

  async function renderEntry(teams = TWO_PER_LANE, showButton = true) {
    const i18n = await createTestI18n("en")
    render(
      <MemoryRouter>
        <LegendaryEventPlanEntry
          eventId="votanUthar"
          showButton={showButton}
          teams={teams}
        />
      </MemoryRouter>,
      { wrapper: i18nWrapper(i18n) }
    )
    return screen.queryByTestId("legendary-event-plan-wizard")
  }

  it("offers a primary Plan this event until the event has a plan", async () => {
    const button = await renderEntry()
    expect(button).toHaveTextContent("Plan this event")
    expect(button).toHaveAttribute("data-planned", "false")
    expect(button).toHaveAttribute(
      "href",
      "/legendary-events/votanUthar/plan/edit?from=overview"
    )
    // Only the offers are in More actions while the projects load and there is nothing to share.
    await userEvent.click(screen.getByRole("button", { name: "More actions" }))
    const items = await screen.findAllByRole("menuitem")
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveAttribute(
      "href",
      "/library/offers?event=legendaryEvent"
    )
  })

  it("offers a secondary Refine plan once a project and the teams exist", async () => {
    projectsState.value = {
      status: "ready",
      projects: [{ project: { projectId: "p1" }, goals: 6, openGoals: 6 }],
      archivedCount: 0,
    } as never
    const button = await renderEntry()
    expect(button).toHaveTextContent("Refine plan")
    expect(button).toHaveAttribute("data-planned", "true")
  })

  it("keeps the projects in More actions without the button where the wizard is unavailable", async () => {
    projectsState.value = {
      status: "ready",
      projects: [
        {
          project: { projectId: "p1", name: "Lysander" },
          goals: 6,
          openGoals: 6,
        },
      ],
      archivedCount: 0,
    } as never
    expect(await renderEntry(TWO_PER_LANE, false)).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "More actions" }))
    expect(await screen.findByTestId("event-project")).toHaveAttribute(
      "href",
      "/plan/goals?project=p1"
    )
  })

  it("offers Go to Projects in More actions while no project is linked", async () => {
    projectsState.value = {
      status: "ready",
      projects: [],
      archivedCount: 0,
    } as never
    await renderEntry()
    await userEvent.click(screen.getByRole("button", { name: "More actions" }))
    expect(await screen.findByTestId("event-projects-open")).toHaveAttribute(
      "href",
      "/plan/projects"
    )
  })
})
