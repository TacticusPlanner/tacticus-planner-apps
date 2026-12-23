import type { i18n as I18n } from "i18next"
import { MemoryRouter } from "react-router"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "@workspace/ui/lib/toast"

import { eventUnitChipData } from "@/entities/legendary-event"
import type { TeamSuggestionsState } from "@/features/legendary-event-plan"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, waitFor } from "@/test/render"

import { StarterTeams } from "./starter-teams"
import type { TeamsViewModel } from "./teams-section"

const states = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
vi.mock("../../../model/legendary-event/teams/lane-suggestions", () => ({
  useLaneSuggestionStates: () => states.current,
}))

let i18n: I18n

const ready = (depth: number): TeamSuggestionsState => ({
  kind: "ready",
  suggestions: [
    {
      objectiveIndexes: [0],
      memberUnitIds: ["ultraCalgar", "ultraTigurius", "ultraTitus"],
      reserveUnitId: null,
      coveredObjectiveIndexes: [0],
      depth,
      gainPoints: 500,
      tokensSaved: 0,
    },
  ],
})

function renderStarters() {
  const createTeam = vi.fn().mockResolvedValue("saved")
  const onCreateTeam = vi.fn()
  render(
    <MemoryRouter>
      <StarterTeams
        chipOf={(unitId) => eventUnitChipData(unitId, undefined)}
        event={utharEvent}
        onCreateTeam={onCreateTeam}
        planHref="/legendary-events/votanUthar/plan/edit?from=run"
        teams={
          {
            eventId: utharEvent.id,
            run: 1,
            actions: { createTeam },
            goals: { goalUnitIds: new Set() },
          } as unknown as TeamsViewModel
        }
      />
    </MemoryRouter>,
    { wrapper: i18nWrapper(i18n) }
  )
  return { createTeam, onCreateTeam }
}

describe("StarterTeams", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    states.current = {
      alpha: ready(7),
      beta: ready(1),
      gamma: { kind: "ready", suggestions: [] },
    }
  })

  it("lists each lane's team and saves them all with one tap", async () => {
    const success = vi.spyOn(toast, "success")
    const { createTeam } = renderStarters()

    const rows = screen.getAllByTestId("starter-team")
    expect(rows.map((row) => row.dataset.lane)).toEqual(["alpha", "beta"])
    expect(rows[0]).toHaveTextContent("Clears ~7 battles")
    expect(rows[1]).toHaveTextContent("Clears ~1 battle")

    fireEvent.click(screen.getByRole("button", { name: "Use these teams" }))
    expect(createTeam.mock.calls.map(([laneId]) => laneId)).toEqual([
      "alpha",
      "beta",
    ])
    await waitFor(() => expect(success).toHaveBeenCalledWith("2 teams created"))
    success.mockRestore()
  })

  it("links the plan wizard as the run tab's", () => {
    renderStarters()
    expect(
      screen.getByRole("link", { name: "Plan this event" })
    ).toHaveAttribute("href", "/legendary-events/votanUthar/plan/edit?from=run")
  })

  it("leads to the plan wizard or an empty team when nothing can be suggested", () => {
    const needs = { kind: "needsEstimates" }
    states.current = { alpha: needs, beta: needs, gamma: needs }
    const { onCreateTeam } = renderStarters()

    expect(screen.queryByTestId("starter-teams-use")).toBeNull()
    expect(screen.getByTestId("starter-teams-empty")).toHaveTextContent(
      "No token plan yet"
    )
    expect(
      screen.getByRole("link", { name: "Plan this event" })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Create team" }))
    expect(onCreateTeam).toHaveBeenCalledWith("alpha")
  })
})
