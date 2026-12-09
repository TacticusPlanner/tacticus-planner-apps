import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { toast } from "@workspace/ui/lib/toast"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { legendaryEventPlanQueries } from "@/entities/legendary-event"
import type { LegendaryEventPlan } from "@/entities/legendary-event"

import { PlanNotesCard } from "./plan-notes-card"

const api = vi.hoisted(() => ({ plan: vi.fn(), capture: vi.fn() }))

vi.mock("@azure/msal-react", () => ({ useIsAuthenticated: () => true }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}))
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: api.capture }),
}))
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  updateLegendaryEventPlan: api.plan,
}))

const EVENT = "votanUthar"

function plan(
  revision: number,
  fields: Partial<LegendaryEventPlan> = {}
): LegendaryEventPlan {
  return {
    eventId: EVENT,
    revision,
    catalogVersion: "1",
    notes: null,
    showPaidOptions: true,
    teams: [],
    runs: [],
    annotations: [],
    ...fields,
  }
}

function setup(initial: LegendaryEventPlan) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  const queryKey = legendaryEventPlanQueries.detail(EVENT).queryKey
  queryClient.setQueryData(queryKey, initial)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  render(<PlanNotesCard eventId={EVENT} />, { wrapper })
  return {
    user: userEvent.setup(),
    cached: () => queryClient.getQueryData<LegendaryEventPlan>(queryKey)!,
  }
}

const input = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "notes.title" })
const status = () => screen.getByTestId("legendary-event-notes-status")

describe("PlanNotesCard", () => {
  beforeEach(() => {
    for (const mock of Object.values(api)) mock.mockReset()
    vi.mocked(toast.error).mockReset()
  })

  it("shows the stored notes, imported from V1 or saved earlier, with no save controls", () => {
    setup(plan(3, { notes: "Beta last" }))
    expect(input().value).toBe("Beta last")
    // The only button is the heading's info button; the description sits behind it.
    expect(
      screen.getAllByRole("button").map((button) => button.textContent)
    ).toHaveLength(1)
    expect(screen.getByRole("button", { name: "notes.info" })).toBeVisible()
    expect(screen.queryByText("notes.description")).toBeNull()
    expect(screen.queryByTestId("legendary-event-notes-count")).toBeNull()
  })

  it("saves as it is typed (on leaving the box) with Show paid options unchanged", async () => {
    api.plan.mockResolvedValue(plan(4, { notes: "Alpha first" }))
    const { user, cached } = setup(plan(3))

    await user.type(input(), "Alpha first")
    await user.tab()

    expect(api.plan).toHaveBeenCalledTimes(1)
    expect(api.plan).toHaveBeenCalledWith(EVENT, {
      expectedRevision: 3,
      notes: "Alpha first",
      showPaidOptions: true,
    })
    expect(cached().notes).toBe("Alpha first")
    expect(input().value).toBe("Alpha first")
    expect(await screen.findByText("notes.saved")).toBeInTheDocument()
    expect(api.capture).toHaveBeenCalledWith({
      type: "legendary_event_notes_saved",
      eventId: EVENT,
      length: 11,
    })
  })

  it("saves after a pause in typing", async () => {
    api.plan.mockResolvedValue(plan(4, { notes: "Beta last!" }))
    const { user } = setup(plan(3, { notes: "Beta last" }))

    await user.type(input(), "!")

    await vi.waitFor(() => expect(api.plan).toHaveBeenCalledTimes(1), {
      timeout: 2000,
    })
  })

  it("clears the notes when the draft is blank", async () => {
    api.plan.mockResolvedValue(plan(4))
    const { user } = setup(plan(3, { notes: "Beta last" }))

    await user.clear(input())
    await user.type(input(), "   ")
    await user.tab()

    expect(api.plan).toHaveBeenCalledWith(
      EVENT,
      expect.objectContaining({ notes: null })
    )
  })

  it("shows the character count only near the limit", async () => {
    setup(plan(3, { notes: "x".repeat(1900) }))
    expect(
      screen.getByTestId("legendary-event-notes-count")
    ).toBeInTheDocument()
  })

  it("keeps the draft and rolls back the plan when the save fails", async () => {
    api.plan.mockRejectedValue(new Error("boom"))
    const { user, cached } = setup(plan(3, { notes: "Beta last" }))

    await user.type(input(), "!")
    await user.tab()

    expect(toast.error).toHaveBeenCalledWith("notes.toasts.error")
    expect(cached().notes).toBe("Beta last")
    expect(input().value).toBe("Beta last!")
    await vi.waitFor(() =>
      expect(status()).toHaveAttribute("data-status", "error")
    )

    // Leaving the box again tries the same draft again.
    api.plan.mockReset()
    api.plan.mockResolvedValue(plan(4, { notes: "Beta last!" }))
    await user.click(input())
    await user.tab()
    await vi.waitFor(() => expect(api.plan).toHaveBeenCalledOnce())
    expect(api.plan).toHaveBeenCalledWith(
      EVENT,
      expect.objectContaining({ notes: "Beta last!" })
    )
  })
})
