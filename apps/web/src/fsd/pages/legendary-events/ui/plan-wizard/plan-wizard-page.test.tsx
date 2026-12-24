import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { createMemoryRouter, RouterProvider } from "react-router"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen } from "@/test/render"

import { PlanWizardPage } from "./plan-wizard-page"
import {
  readCreatedPlan,
  saveCreatedPlan,
} from "../../model/plan-wizard/created-plan-storage"
import { planInputs } from "../../model/plan-wizard/plan.fixtures"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"

let source: PlanSource = { status: "loading" }
const syncNow = vi.hoisted(() => vi.fn())
vi.mock("../../model/plan-wizard/use-plan-source", () => ({
  usePlanSource: () => source,
}))
vi.mock("./plan-wizard", () => ({
  PlanWizard: ({ onStartOver }: { onStartOver: () => void }) => (
    <button data-testid="plan-wizard" onClick={onStartOver} type="button" />
  ),
}))
vi.mock("../shared/other-event-live-notice", () => ({
  OtherEventLiveNotice: ({ eventId }: { eventId: string }) => (
    <p role="note">{eventId}</p>
  ),
}))
vi.mock("@/features/player-data-sync", () => ({
  usePlayerDataSyncStatus: () => ({
    isSyncing: false,
    statusText: "Never synced",
    syncDisabled: false,
    syncNow,
  }),
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => () => "Uthar",
}))

let i18n: I18n
beforeAll(async () => {
  i18n = await createTestI18n("en")
})

function renderPage() {
  const router = createMemoryRouter(
    [
      {
        path: "/legendary-events/:eventId/plan/edit",
        element: <PlanWizardPage />,
      },
    ],
    { initialEntries: [`/legendary-events/${utharEvent.id}/plan/edit`] }
  )
  render(<RouterProvider router={router} />, { wrapper: i18nWrapper(i18n) })
}

describe("PlanWizardPage", () => {
  it("says the event unit has no step left to reach, with a link back", () => {
    source = {
      status: "nothingToReach",
      event: utharEvent,
      reason: "fullyAscended",
    }
    renderPage()
    expect(
      screen.getByTestId("plan-wizard-nothing-to-reach")
    ).toHaveTextContent("Uthar has no step left to reach in this event.")
    expect(
      screen.getByRole("link", { name: "Back to the event" })
    ).toHaveAttribute("href", `/legendary-events/${utharEvent.id}`)
    expect(screen.queryByTestId("plan-wizard")).not.toBeInTheDocument()
  })

  it("puts the other-event-live note above the wizard", () => {
    source = { status: "ready", event: utharEvent } as PlanSource
    renderPage()
    expect(screen.getByRole("note")).toHaveTextContent(utharEvent.id)
    expect(screen.getByTestId("plan-wizard")).toBeInTheDocument()
  })

  it("names the missing dataset when clear estimates are unavailable", () => {
    source = {
      status: "noEstimates",
      event: utharEvent,
      missing: ["unitPower"],
    }
    renderPage()
    expect(screen.getByTestId("plan-wizard-no-estimates")).toHaveTextContent(
      "This plan needs clear estimates. Missing: unit power."
    )
  })

  it("waits for the first sync, and offers one when none is running", async () => {
    source = { status: "syncing" }
    renderPage()
    expect(screen.getByRole("status")).toHaveTextContent(
      "Waiting for your roster to sync"
    )
    source = { status: "notSynced", event: utharEvent }
    renderPage()
    expect(screen.getByTestId("plan-wizard-not-synced")).toHaveTextContent(
      "Your roster isn't synced yet"
    )
    await userEvent.click(
      screen.getByRole("button", { name: "Sync with Tacticus" })
    )
    expect(syncNow).toHaveBeenCalledOnce()
  })

  it("starts over from nothing, the plan created last included", async () => {
    const { roster } = planInputs()
    source = {
      status: "ready",
      event: utharEvent,
    } as Extract<PlanSource, { status: "ready" }>
    saveCreatedPlan(utharEvent.id, roster, {
      target: "fiveStars",
      horizon: 3,
      upgrades: [],
      removedTeams: [],
    })
    renderPage()
    await userEvent.click(screen.getByTestId("plan-wizard"))
    expect(readCreatedPlan(utharEvent.id, roster)).toBeNull()
  })

  it("offers Retry when a read failed", async () => {
    const retry = vi.fn()
    source = { status: "error", retry }
    renderPage()
    await userEvent.click(screen.getByRole("button"))
    expect(retry).toHaveBeenCalledOnce()
  })
})
