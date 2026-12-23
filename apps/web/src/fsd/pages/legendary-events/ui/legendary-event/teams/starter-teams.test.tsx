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

const sync = vi.hoisted(() => ({
  isSyncing: false,
  statusText: "Never synced",
  syncDisabled: false,
  syncNow: vi.fn(),
}))
vi.mock("@/features/player-data-sync", () => ({
  usePlayerDataSyncStatus: () => sync,
}))

let i18n: I18n

const ready = (
  depth: number,
  reserveUnitId: string | null = null
): TeamSuggestionsState => ({
  kind: "ready",
  suggestions: [
    {
      objectiveIndexes: [0],
      memberUnitIds: ["ultraCalgar", "ultraTigurius", "ultraTitus"],
      reserveUnitId,
      coveredObjectiveIndexes: [0],
      depth,
      gainPoints: 500,
      tokensSaved: 0,
    },
  ],
})

function renderStarters({ synced = true, pending = false } = {}) {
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
            state: { kind: "ready", roster: synced ? [] : undefined },
            actions: { createTeam, pending },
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
    expect(screen.getByTestId("starter-team-none")).toHaveTextContent(
      "GammaNo team can earn points here right now"
    )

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

  it("can't be tapped again while the plan is still saving", () => {
    const { createTeam } = renderStarters({ pending: true })

    const use = screen.getByTestId("starter-teams-use")
    expect(use).toBeDisabled()
    fireEvent.click(use)
    expect(createTeam).not.toHaveBeenCalled()
  })

  it("names the lane whose team wasn't saved", async () => {
    const success = vi.spyOn(toast, "success")
    const error = vi.spyOn(toast, "error")
    const { createTeam } = renderStarters()
    createTeam.mockResolvedValueOnce("saved").mockResolvedValueOnce("error")

    fireEvent.click(screen.getByRole("button", { name: "Use these teams" }))
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "1 team created, but none for Beta. Create one on Teams."
      )
    )
    expect(success).not.toHaveBeenCalled()
    success.mockRestore()
    error.mockRestore()
  })

  it("shows the reserve it saves, labelled", () => {
    states.current = {
      ...states.current,
      alpha: ready(7, "ultraEliminatorSgt"),
    }
    renderStarters()

    const reserves = screen.getAllByTestId("starter-team-reserve")
    expect(reserves).toHaveLength(1)
    expect(reserves[0]).toHaveTextContent("Reserve")
  })

  it("speaks of one team when one lane has one", () => {
    const none = { kind: "ready", suggestions: [] }
    states.current = { alpha: ready(7), beta: none, gamma: none }
    renderStarters()

    expect(screen.getByTestId("starter-teams")).toHaveTextContent(
      "You can change it later on Teams."
    )
    expect(
      screen.getByRole("button", { name: "Use this team" })
    ).toBeInTheDocument()
  })

  it("asks for a sync when the roster isn't synced", () => {
    const needs = { kind: "needsEstimates" }
    states.current = { alpha: needs, beta: needs, gamma: needs }
    renderStarters({ synced: false })

    const empty = screen.getByTestId("starter-teams-not-synced")
    expect(empty).toHaveTextContent("Your roster isn't synced yet")
    expect(empty).toHaveTextContent("Never synced")
    expect(screen.queryByRole("button", { name: "Create team" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Sync with Tacticus" }))
    expect(sync.syncNow).toHaveBeenCalledOnce()
  })

  it("offers an empty team when nothing can be suggested", () => {
    const none = { kind: "ready", suggestions: [] }
    states.current = { alpha: none, beta: none, gamma: none }
    const { onCreateTeam } = renderStarters()

    expect(screen.queryByTestId("starter-teams-use")).toBeNull()
    expect(screen.getByTestId("starter-teams-empty")).toHaveTextContent(
      "No token plan yet"
    )
    // The tab strip has Plan this event already.
    expect(screen.queryByRole("link", { name: "Plan this event" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Create team" }))
    expect(onCreateTeam).toHaveBeenCalledWith("alpha")
  })
})
