import type { ReactNode } from "react"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { CreateGoalLauncherContext } from "@/entities/goal"
import type { UpgradeImpactRow } from "@/entities/legendary-event"
import { createTestI18n } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import type { UpgradeImpactState } from "../model/upgrade-impact-state"
import { UpgradeImpactSection } from "./upgrade-impact-section"
import { I18nextProvider } from "react-i18next"

const capture = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: capture }),
}))

let i18n: I18n
const launch = vi.fn()

const unit = (unitId: string) =>
  ({
    unitId,
    rank: "Gold1",
    progressionIndex: "Epic:RedThreeStars",
  }) as UpgradeImpactRow["step"]["unit"]
const row = (unitId: string): UpgradeImpactRow => ({
  unitId,
  step: {
    kind: "ascension",
    progression: "Epic:RedThreeStars",
    unit: unit(unitId),
  },
  gainPoints: 191,
  teams: [{ teamId: "four", depthBefore: 5, depthAfter: 6 }],
})
const WORKED: UpgradeImpactState = {
  kind: "ready",
  impact: {
    baselinePoints: 620,
    rows: ["ultraCalgar", "ultraApothecary", "ultraTigurius", "ultraTitus"].map(
      row
    ),
  },
}
const NAMES: Record<string, string> = {
  ultraCalgar: "Calgar",
  ultraApothecary: "Incisus",
  ultraTigurius: "Tigurius",
  ultraTitus: "Titus",
}

function renderSection(
  state: UpgradeImpactState,
  {
    layout = "table",
    goalTargets,
  }: {
    layout?: "table" | "list"
    goalTargets?: Parameters<typeof UpgradeImpactSection>[0]["goalTargets"]
  } = {}
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <CreateGoalLauncherContext.Provider value={launch}>
        {children}
      </CreateGoalLauncherContext.Provider>
    </I18nextProvider>
  )
  return render(
    <UpgradeImpactSection
      eventId="votanUthar"
      goalTargets={goalTargets}
      lanes={[{ laneId: "alpha", state }]}
      layout={layout}
      nameOf={(unitId) => NAMES[unitId] ?? unitId}
      onOpenTeams={openTeams}
      teamName={() => "Four"}
    />,
    { wrapper }
  )
}

const summary = () => screen.getByTestId("upgrade-impact-summary")
const openTeams = vi.fn()

describe("UpgradeImpactSection", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    window.localStorage.clear()
    launch.mockReset()
    capture.mockReset()
    openTeams.mockReset()
  })

  it("shows each lane's summary and its rows in one card (feedback Dec 10)", () => {
    renderSection(WORKED)
    expect(
      screen.getByRole("heading", { name: "Upgrade impact" })
    ).toBeInTheDocument()
    const lane = screen.getByTestId("legendary-event-upgrade-impact")
    expect(lane).toHaveAttribute("data-lane", "alpha")
    expect(lane).toHaveTextContent("Alpha")
    expect(summary()).toHaveTextContent("4 upgrades add points · best +191")
    const rows = screen.getAllByTestId("upgrade-impact-row")
    expect(rows.map((element) => element.dataset.unit)).toEqual([
      "ultraCalgar",
      "ultraApothecary",
      "ultraTigurius",
      "ultraTitus",
    ])
    expect(
      within(rows[2]!).getByTestId("upgrade-impact-step")
    ).toHaveTextContent("Ascension to Epic 3★")
    expect(
      within(rows[2]!).getByTestId("upgrade-impact-teams")
    ).toHaveTextContent("Four: battle 5 → 6")
    expect(
      within(rows[2]!).getByTestId("upgrade-impact-gain")
    ).toHaveTextContent("+191 points")
  })

  it("opens the goal sheet prefilled for a row's step", () => {
    renderSection(WORKED)
    fireEvent.click(
      screen.getByRole("button", { name: "Create goal for Tigurius" })
    )
    expect(launch).toHaveBeenCalledWith({
      entityType: "Character",
      entityId: "ultraTigurius",
      goalType: "Ascension",
      requiredProgression: "Epic:RedThreeStars",
    })
    expect(capture).toHaveBeenCalledWith({
      type: "legendary_event_create_goal_opened",
      eventId: "votanUthar",
      laneId: "alpha",
      source: "upgradeImpact",
      goalType: "Ascension",
    })
  })

  it("shows In goals when an Active goal reaches the step", () => {
    renderSection(WORKED, {
      goalTargets: new Map([
        [
          "ultraTigurius",
          {
            unitId: "ultraTigurius",
            goals: [
              {
                goalId: "g",
                kind: "Ascension",
                progressionEnd: "Legendary:RedThreeStars",
              },
            ],
          },
        ],
      ]),
    })
    const tigurius = screen
      .getAllByTestId("upgrade-impact-row")
      .find((element) => element.dataset.unit === "ultraTigurius")!
    expect(
      within(tigurius).getByTestId("upgrade-impact-in-goals")
    ).toBeVisible()
    expect(
      within(tigurius).queryByTestId("upgrade-impact-create-goal")
    ).not.toBeInTheDocument()
    expect(within(tigurius).getByTestId("unit-goal-badge")).toBeInTheDocument()
  })

  it("names every empty state in the header", () => {
    const { rerender } = renderSection({ kind: "noTeams" })
    expect(summary()).toHaveTextContent(
      "Add a team to see which upgrades add points"
    )
    rerender(
      <UpgradeImpactSection
        eventId="votanUthar"
        goalTargets={undefined}
        lanes={[{ laneId: "alpha", state: { kind: "needsEstimates" } }]}
        layout="table"
        nameOf={(unitId) => unitId}
        teamName={() => "Four"}
      />
    )
    expect(summary()).toHaveTextContent("Needs clear estimates")
    rerender(
      <UpgradeImpactSection
        eventId="votanUthar"
        goalTargets={undefined}
        lanes={[
          {
            laneId: "alpha",
            state: { kind: "ready", impact: { baselinePoints: 0, rows: [] } },
          },
        ]}
        layout="table"
        nameOf={(unitId) => unitId}
        teamName={() => "Four"}
      />
    )
    expect(summary()).toHaveTextContent(
      "No single next step adds points on this lane"
    )
  })

  it("offers Go to Teams on a lane without teams", () => {
    renderSection({ kind: "noTeams" })
    fireEvent.click(screen.getByTestId("upgrade-impact-open-teams"))
    expect(openTeams).toHaveBeenCalledWith("alpha")
    expect(screen.queryAllByTestId("upgrade-impact-row")).toHaveLength(0)
  })

  it("renders two-line cards with icon buttons on mobile", () => {
    renderSection(WORKED, { layout: "list" })
    expect(screen.getByTestId("upgrade-impact-list")).toBeInTheDocument()
    const button = screen.getByRole("button", {
      name: "Create goal for Calgar",
    })
    expect(button).toHaveClass("size-11")
    expect(button).not.toHaveTextContent("Create goal")
  })
})
