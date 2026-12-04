import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { LatestUpdate } from "@/shared/userjot"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { date?: string }) =>
      options?.date ? `${key} ${options.date}` : key,
    i18n: { language: "en" },
  }),
}))

const feed = vi.hoisted(() => ({ data: null as LatestUpdate | null }))
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({ data: feed.data }),
}))

import { WhatsNewCard } from "./whats-new-card"

const NOW = Date.parse("2026-12-04T12:00:00Z")
const DAY_MS = 24 * 60 * 60_000
const POST: LatestUpdate = {
  id: "upd_1",
  title: "What's new in V2.8",
  excerpt: "Plan the Survival event on Plan > Survival.",
  publishedAtMs: NOW - 3 * DAY_MS,
}

function renderCard() {
  return render(
    <MemoryRouter>
      <WhatsNewCard />
    </MemoryRouter>
  )
}

describe("WhatsNewCard", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
    feed.data = POST
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("shows the newest post with its release date and opens it in the widget", () => {
    renderCard()

    expect(screen.getByText("What's new in V2.8")).toBeVisible()
    expect(screen.getByText("home.whatsNew.released Dec 1")).toBeVisible()
    expect(
      screen.getByText("Plan the Survival event on Plan > Survival.")
    ).toBeVisible()
    expect(
      screen.getByRole("link", { name: "home.whatsNew.open" })
    ).toHaveAttribute("href", "/?changelog=upd_1")
  })

  it("names the card when the post has no title", () => {
    feed.data = { ...POST, title: "", excerpt: "" }
    renderCard()

    expect(screen.getByText("home.whatsNew.title")).toBeVisible()
  })

  it("stays hidden on this device after Dismiss, until a newer post", async () => {
    const user = userEvent.setup()
    const { unmount } = renderCard()

    await user.click(
      screen.getByRole("button", { name: "home.whatsNew.dismiss" })
    )
    expect(screen.queryByTestId("home-whats-new")).not.toBeInTheDocument()

    unmount()
    renderCard()
    expect(screen.queryByTestId("home-whats-new")).not.toBeInTheDocument()

    feed.data = { ...POST, id: "upd_2" }
    renderCard()
    expect(screen.getByTestId("home-whats-new")).toBeVisible()
  })

  it("hides once the post is opened from the card", async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(screen.getByRole("link", { name: "home.whatsNew.open" }))

    expect(screen.queryByTestId("home-whats-new")).not.toBeInTheDocument()
  })

  it("stays hidden for a post already opened elsewhere, or older than two weeks", () => {
    localStorage.setItem("tp.userjot.lastOpenedUpdateId", "upd_1")
    const { unmount } = renderCard()
    expect(screen.queryByTestId("home-whats-new")).not.toBeInTheDocument()
    unmount()

    localStorage.clear()
    feed.data = { ...POST, publishedAtMs: NOW - 15 * DAY_MS }
    renderCard()
    expect(screen.queryByTestId("home-whats-new")).not.toBeInTheDocument()
  })
})
