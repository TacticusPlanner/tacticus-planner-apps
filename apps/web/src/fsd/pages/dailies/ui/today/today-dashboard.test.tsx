import userEvent from "@testing-library/user-event"
import { battleIdSchema } from "@workspace/game-domain"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { DailyRaidsViewModel } from "@/features/daily-raids"
import { act, fireEvent, render, screen, within } from "@/test/render"
import { battle, offPlanBattle, ready } from "@/test/fixtures/daily-raids"

import { TodayDashboard } from "./today-dashboard"
import { storedPreference, writePreference } from "@/shared/lib"

// The shop card and the campaign event tile read their own data; their behaviour has its own tests.
vi.mock("../../model/today-shop-recommendations", () => ({
  TODAY_SHOPS_ID: "today-shops",
  useTodayShopRecommendations: () => ({ status: "no-goals" }),
}))
vi.mock("../today-shops", () => ({
  TodayShops: () => (
    <section aria-label="Shop recommendations" data-testid="today-shops" />
  ),
}))
vi.mock("../campaign-event-status", () => ({
  CampaignEventTile: () => <div data-testid="campaign-event-status" />,
}))

function renderDashboard(raids: DailyRaidsViewModel) {
  return render(<TodayDashboard raids={raids} />, { route: "/dailies/raids" })
}

const planCard = () => screen.queryByRole("region", { name: "Today's plan" })
const bonusCards = () =>
  screen.queryAllByRole("region", { name: "Bonus raids" })

function withOnslaught() {
  const base = ready()
  return ready({
    today: {
      ...base.today,
      onslaughtEntries: [{ goalId: "g1", runs: 1.2, expectedShards: 6 }],
    },
    todaysAttempts: [{ battleId: battle, attemptsUsed: 6, attemptsLeft: 4 }],
  })
}

describe("TodayDashboard", () => {
  it("renders the five cards in reading order: plan, bonus, shops, Onslaught, attempts", () => {
    renderDashboard(withOnslaught())

    const order = [
      planCard(),
      bonusCards()[0],
      ...["today-shops", "today-onslaught", "todays-attempts"].map((testId) =>
        screen.getByTestId(testId)
      ),
    ]
    for (let index = 1; index < order.length; index++) {
      expect(
        order[index - 1]!.compareDocumentPosition(order[index]!) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    }
    expect(
      screen.getByRole("region", { name: "Today's plan" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Bonus raids" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Onslaught" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Today's attempts" })
    ).toBeInTheDocument()
  })

  it("lays the grid out with container queries: 2 tracks from 42rem, 4 from 84rem, the plan spanning two", () => {
    renderDashboard(ready())

    expect(screen.getByTestId("today-page")).toHaveClass("@container")
    expect(screen.getByTestId("today-grid")).toHaveClass(
      "@2xl:grid-cols-2",
      "@[84rem]:grid-cols-4",
      "items-start"
    )
    expect(screen.getByTestId("today-plan-area")).toHaveClass("@2xl:col-span-2")
  })

  it("shows the Onslaught card and tile when Onslaught is the only thing left to farm (REQ-360)", () => {
    const base = withOnslaught()
    const none = { entries: [], energyTotal: 0, raidsTotal: 0 }
    renderDashboard(
      ready({
        today: { ...base.today, ...none },
        bonus: { ...base.bonus, ...none },
        raidsLeftToday: { ...base.raidsLeftToday, ...none },
        planDays: [{ ...base.today, ...none }],
      })
    )

    expect(
      screen.getByRole("region", { name: "Onslaught" })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /^Onslaught: / })).toHaveAttribute(
      "href",
      "#today-onslaught"
    )
    expect(
      within(planCard()!).getByText(
        "None of your active goals have farmable campaign needs."
      )
    ).toBeInTheDocument()
  })

  it("says no raids are left for today, beside the Onslaught card, when the plan raids again tomorrow", () => {
    const base = withOnslaught()
    renderDashboard(
      ready({
        today: { ...base.today, entries: [] },
        bonus: { ...base.bonus, entries: [] },
      })
    )

    expect(
      within(planCard()!).getByText("No raids left for today.")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("region", { name: "Onslaught" })
    ).toBeInTheDocument()
  })

  it("puts the bonus card in the plan's place at the energy limit, with its caption and every entry", () => {
    renderDashboard(ready({ dailyEnergy: 288, realEnergyUsedToday: 300 }))

    expect(planCard()).not.toBeInTheDocument()
    const planArea = within(screen.getByTestId("today-plan-area"))
    const bonus = planArea.getByRole("region", { name: "Bonus raids" })
    expect(bonus).toHaveAttribute("data-limit", "reached")
    expect(
      within(bonus).getByTestId("bonus-energy-limit-reached")
    ).toHaveTextContent("Daily energy limit reached")
    // 2 plan entries + 4 bonus entries, all shown.
    expect(within(bonus).getByTestId("raid-upgrade-g2-B4")).toBeInTheDocument()
    expect(
      within(bonus).queryByRole("button", { name: /^Show \d+ more$/ })
    ).not.toBeInTheDocument()
  })

  it("puts the bonus card in the plan's place below the limit when the plan is empty, still truncated and uncaptioned", () => {
    const base = ready()
    renderDashboard(ready({ today: { ...base.today, entries: [] } }))

    expect(planCard()).not.toBeInTheDocument()
    const planArea = within(screen.getByTestId("today-plan-area"))
    const bonus = planArea.getByRole("region", { name: "Bonus raids" })
    expect(bonus).not.toHaveAttribute("data-limit")
    expect(
      within(bonus).queryByTestId("bonus-energy-limit-reached")
    ).not.toBeInTheDocument()
    expect(
      within(bonus).queryByTestId("raid-upgrade-g2-B4")
    ).not.toBeInTheDocument()
    expect(
      within(bonus).getByRole("button", { name: "Show 1 more" })
    ).toBeInTheDocument()
    // Not repeated beside the plan area.
    expect(bonusCards()).toHaveLength(1)
  })

  it("puts the bonus card in the plan's place when every plan node is raided out below the limit", () => {
    // Both plan entries sit on B1, which has no real attempts left; the bonus raids are on B2.
    const base = ready()
    renderDashboard(
      ready({
        attemptsLeftByBattle: new Map([[battle, 0]]),
        bonus: {
          ...base.bonus,
          entries: base.bonus.entries.map((entry) => ({
            ...entry,
            battleId: offPlanBattle,
          })),
        },
      })
    )

    expect(planCard()).not.toBeInTheDocument()
    const bonus = within(screen.getByTestId("today-plan-area")).getByRole(
      "region",
      {
        name: "Bonus raids",
      }
    )
    expect(bonus).not.toHaveAttribute("data-limit")
    expect(bonusCards()).toHaveLength(1)
  })

  it("shows the top 3 bonus entries, Show N more reveals the rest and Show less hides them again", async () => {
    const user = userEvent.setup()
    renderDashboard(ready())

    const bonus = within(bonusCards()[0]!)
    expect(bonus.getByText("if energy is left")).toBeInTheDocument()
    expect(bonus.queryByTestId("raid-upgrade-g2-B4")).not.toBeInTheDocument()
    // 4 entries: one more after the top 3.
    await user.click(bonus.getByRole("button", { name: "Show 1 more" }))
    expect(bonus.getByTestId("raid-upgrade-g2-B4")).toBeInTheDocument()
    expect(
      bonus.queryByRole("button", { name: /^Show \d+ more$/ })
    ).not.toBeInTheDocument()
    await user.click(bonus.getByRole("button", { name: "Show less" }))
    expect(bonus.queryByTestId("raid-upgrade-g2-B4")).not.toBeInTheDocument()
  })

  it("links Bonus raids to Plan > Schedule below the limit, not at the limit", () => {
    const { unmount } = renderDashboard(ready())
    expect(
      within(bonusCards()[0]!).getByRole("link", { name: "Full schedule" })
    ).toHaveAttribute("href", "/plan/schedule")
    unmount()

    renderDashboard(ready({ dailyEnergy: 288, realEnergyUsedToday: 300 }))
    expect(
      within(bonusCards()[0]!).queryByRole("link", { name: "Full schedule" })
    ).not.toBeInTheDocument()
  })

  it("leaves the bonus card out when no entry qualifies, so Shops moves up", () => {
    const base = ready()
    renderDashboard(ready({ bonus: { ...base.bonus, entries: [] } }))

    expect(bonusCards()).toHaveLength(0)
    const sideColumn = screen.getByTestId("today-shops").parentElement!
    expect(sideColumn.firstElementChild).toBe(screen.getByTestId("today-shops"))
  })

  it("leaves the Onslaught card and tile out when no goal needs a run", () => {
    renderDashboard(ready())

    expect(screen.queryByTestId("today-onslaught")).not.toBeInTheDocument()
    expect(
      within(
        screen.getByRole("region", { name: "Today at a glance" })
      ).queryByText("Onslaught")
    ).not.toBeInTheDocument()
    const sideColumn = screen.getByTestId("todays-attempts").parentElement!
    expect(sideColumn.firstElementChild).toBe(
      screen.getByTestId("todays-attempts")
    )
  })

  it("keeps the plan card while the raids load, Shops mounted but hidden until the plan", () => {
    renderDashboard({ status: "loading" })

    expect(
      within(planCard()!).getByTestId("dailies-loading")
    ).toBeInTheDocument()
    expect(screen.getByTestId("today-shops")).toBeInTheDocument()
    // Hidden at every width: the arriving plan (or the Bonus raids card above it) would push it
    // down the screen.
    expect(screen.getByTestId("today-shops-slot")).toHaveClass("hidden")
    expect(screen.getByTestId("today-shops-slot")).not.toHaveClass("@2xl:block")
    expect(bonusCards()).toHaveLength(0)
    expect(screen.queryByTestId("today-onslaught")).not.toBeInTheDocument()
    expect(screen.queryByTestId("todays-attempts")).not.toBeInTheDocument()
  })

  it.each([
    ["ready", ready()],
    ["failed", { status: "error" } as DailyRaidsViewModel],
  ])("shows Shops once the raids are %s", (_, raids) => {
    renderDashboard(raids)

    expect(screen.getByTestId("today-shops-slot")).not.toHaveClass("hidden")
  })

  it("shows the plan's error state inside the plan card, not as a card of its own", () => {
    renderDashboard({ status: "error" })

    const error = within(planCard()!).getByTestId("dailies-error")
    expect(error).not.toHaveAttribute("data-slot", "card")
  })

  it("heads the plan card with its visible node count", () => {
    renderDashboard(ready())

    // Two plan entries at B1, which has attempts left.
    expect(
      within(planCard()!).getByText("2 nodes · goal priority order")
    ).toBeInTheDocument()
  })

  it("does not claim goal priority order in the plan card's header with Combine goals", () => {
    renderDashboard(ready({ combinedProgressByDay: new Map() }))

    expect(
      within(planCard()!).getByText("2 nodes · all goals as one list")
    ).toBeInTheDocument()
  })

  it("lists today's attempts as compact rows with a header total", () => {
    const nodes = ["N1", "N2", "N3"].map((id) => battleIdSchema.parse(id))
    renderDashboard(
      ready({
        todaysAttempts: [
          { battleId: battle, attemptsUsed: 6, attemptsLeft: 4 },
          { battleId: offPlanBattle, attemptsUsed: 6, attemptsLeft: 0 },
          ...[10, 5, 2].map((attemptsUsed, index) => ({
            battleId: nodes[index]!,
            attemptsUsed,
            attemptsLeft: 0,
          })),
        ],
      })
    )

    const card = within(screen.getByTestId("todays-attempts"))
    // 6 + 6 + 10 + 5 + 2 = 29 attempts over 5 nodes.
    expect(card.getByText("5 nodes · 29 attempts")).toBeInTheDocument()
    const row = card.getByTestId(`todays-attempt-${offPlanBattle}`)
    expect(row).toHaveAccessibleName(
      "Adamantium, Death Guard Extremis 3, 6 attempts"
    )
    expect(within(row).getByText("6 attempts")).toBeInTheDocument()
  })

  it("groups Today's attempts by upgrade, showing a material's have / need once", () => {
    writePreference(storedPreference("dailies", "raidGrouping"), "upgrade")
    const mirror = battleIdSchema.parse("B2M")
    const base = ready()
    const offPlanResource = base.resourceByBattleId.get(offPlanBattle)
    if (!offPlanResource) throw new Error("fixture lacks the off-plan drop")
    renderDashboard(
      ready({
        resourceTotals: new Map([
          ...base.resourceTotals,
          ["adamantium", { owned: 39, target: 136 }],
        ]),
        resourceByBattleId: new Map([
          ...base.resourceByBattleId,
          [mirror, offPlanResource],
        ]),
        locationsByBattleId: new Map([
          ...base.locationsByBattleId,
          [
            mirror,
            {
              id: mirror,
              campaignName: "Death Guard Mirror",
              nodeLabel: "Extremis 6",
              shortLabel: "Death Guard Mirror EX 6",
              challenge: false,
              icon: "/campaign.png",
            },
          ],
        ]),
        todaysAttempts: [
          { battleId: offPlanBattle, attemptsUsed: 3, attemptsLeft: 0 },
          { battleId: mirror, attemptsUsed: 5, attemptsLeft: 0 },
        ],
      })
    )

    const group = within(screen.getByTestId("todays-attempts-group-adamantium"))
    expect(group.getAllByText("39 / 136")).toHaveLength(1)
    // Most attempts first, each row still named in full for assistive technology.
    expect(
      group.getAllByRole("listitem").map((row) => row.dataset.testid)
    ).toEqual([`todays-attempt-${mirror}`, `todays-attempt-${offPlanBattle}`])
    expect(group.getByTestId(`todays-attempt-${mirror}`)).toHaveAccessibleName(
      "Adamantium, Death Guard Mirror Extremis 6, 5 attempts, 39 of 136 owned"
    )
  })

  it("keeps each raided node's have/need on Today's attempts, marking a covered resource done", () => {
    const base = ready()
    renderDashboard(
      ready({
        resourceTotals: new Map([
          ...base.resourceTotals,
          ["adamantium", { owned: 24, target: 24 }],
        ]),
        todaysAttempts: [
          { battleId: battle, attemptsUsed: 10, attemptsLeft: 0 },
          { battleId: offPlanBattle, attemptsUsed: 3, attemptsLeft: 0 },
        ],
      })
    )

    const card = within(screen.getByTestId("todays-attempts"))
    // B1 is planned for U1: the have/need over every goal, still shown with its attempts spent.
    const planned = card.getByTestId(`todays-attempt-${battle}`)
    expect(
      within(planned).getByTestId(`todays-attempt-${battle}-progress`)
    ).toHaveTextContent("265 / 500")
    expect(
      within(planned).getByTestId(`todays-attempt-${battle}-progress`)
    ).not.toHaveAttribute("data-done")
    expect(planned).toHaveAccessibleName(
      "Ceramite, Indomitus Elite 1, 10 attempts, 265 of 500 owned"
    )
    // B2 sits outside the plan; its catalog drop is fully covered, so it reads done.
    const covered = card.getByTestId(`todays-attempt-${offPlanBattle}`)
    const progress = within(covered).getByTestId(
      `todays-attempt-${offPlanBattle}-progress`
    )
    expect(progress).toHaveTextContent("24 / 24Done")
    expect(progress).toHaveAttribute("data-done", "true")
    expect(covered).toHaveAccessibleName(
      "Adamantium, Death Guard Extremis 3, 3 attempts, 24 of 24 owned, done"
    )
  })

  it("shows no have/need on Today's attempts for a drop no goal needs", () => {
    renderDashboard(
      ready({
        todaysAttempts: [
          { battleId: offPlanBattle, attemptsUsed: 3, attemptsLeft: 0 },
        ],
      })
    )

    expect(
      screen.queryByTestId(`todays-attempt-${offPlanBattle}-progress`)
    ).not.toBeInTheDocument()
  })

  it("shows an explicit empty state for today's attempts", () => {
    renderDashboard(ready({ todaysAttempts: [] }))

    expect(
      within(screen.getByTestId("todays-attempts")).getByText(
        "No real attempts recorded yet today."
      )
    ).toBeInTheDocument()
  })

  it("lists today's Onslaught runs with the whole tokens on the card", () => {
    renderDashboard(withOnslaught())

    const card = within(screen.getByTestId("today-onslaught"))
    expect(card.getByTestId("today-onslaught-bellator")).toBeInTheDocument()
    // 1.2 expected runs need 2 whole tokens.
    expect(card.getByText("2")).toBeInTheDocument()
  })
})

describe("TodayDashboard when a sync changes the plan", () => {
  // jsdom has no layout. Here the plan area is `plan` tall unless held; Bonus raids and Shops are
  // 200 tall and follow it 14px apart, or sit beside it on four tracks. The screen is 768px tall.
  const layout = { plan: 500, width: 390, fourTracks: false }
  const heightOf = (element: HTMLElement) => {
    if (element.dataset.testid !== "today-plan-area") return 200
    const { height, minHeight } = element.style
    return height
      ? Number.parseFloat(height)
      : Math.max(layout.plan, Number.parseFloat(minHeight || "0"))
  }
  const offsetOf = (element: HTMLElement) => {
    const testId = element.dataset.testid ?? ""
    if (!["today-bonus-slot", "today-shops-slot"].includes(testId)) return 0
    const first = layout.fourTracks
      ? 0
      : heightOf(screen.getByTestId("today-plan-area")) + 14
    return testId === "today-shops-slot" &&
      screen.queryByTestId("today-bonus-slot")
      ? first + 214
      : first
  }
  let onResize = () => {}

  beforeEach(() => {
    Object.assign(layout, { plan: 500, width: 390, fourTracks: false })
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200)
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(
      () => layout.width
    )
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const top = offsetOf(this) - window.scrollY
        return new DOMRect(0, top, layout.width, heightOf(this))
      }
    )
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          onResize = callback
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.scrollY = 0
  })

  function syncTo(
    plan: number,
    { from = ready(), scroll = 0, to = ready() } = {}
  ) {
    const { rerender } = renderDashboard(from)
    if (scroll > 0) scrollTo(scroll)
    layout.plan = plan
    rerender(<TodayDashboard raids={to} />)
    return (raids: DailyRaidsViewModel) =>
      rerender(<TodayDashboard raids={raids} />)
  }
  function scrollTo(top: number) {
    window.scrollY = top
    fireEvent.scroll(window)
  }
  const withoutBonus = () => ready({ bonus: { ...ready().bonus, entries: [] } })
  const planArea = () => screen.getByTestId("today-plan-area")
  const held = () => planArea().dataset.hold
  const showAll = () => screen.queryByRole("button", { name: /^Show all/ })

  it("keeps the height of a plan that got shorter", () => {
    syncTo(300)

    expect(planArea()).toHaveStyle({ minHeight: "500px" })
    expect(showAll()).not.toBeInTheDocument()
  })

  it("clips a plan that got longer until the player asks for all of it", async () => {
    syncTo(900)

    expect(planArea()).toHaveStyle({ height: "500px" })
    expect(showAll()).toHaveTextContent("Show all 2")
    await userEvent.click(showAll()!)

    expect(planArea().style.height).toBe("")
    expect(showAll()).not.toBeInTheDocument()
    // The button is gone, so focus goes on in the list.
    expect(planArea()).toContainElement(document.activeElement as HTMLElement)
  })

  it("leaves a plan that reaches below the screen alone", () => {
    layout.plan = 900
    syncTo(1400)

    expect(held()).toBeUndefined()
  })

  it("leaves the plan alone on four tracks, where the cards sit beside it", () => {
    layout.fourTracks = true
    syncTo(900, { from: withoutBonus() })

    expect(held()).toBeUndefined()
  })

  it("doesn't take a new Bonus raids card's height from the plan", () => {
    syncTo(500, { from: withoutBonus() })

    expect(held()).toBeUndefined()
  })

  it("gives the plan area the height of a Bonus raids card that takes the plan's place", () => {
    syncTo(1200, { to: ready({ realEnergyUsedToday: 300 }) })

    // The plan's 500px and the Bonus raids card's 200px with its 14px gap.
    expect(planArea()).toHaveStyle({ height: "714px" })
    expect(showAll()).toHaveTextContent("Show all 6")
  })

  it("names no total for Bonus raids cut to its top 3 in the plan's place", () => {
    const base = ready()
    syncTo(1200, {
      to: ready({ today: { ...base.today, entries: [] } }),
    })

    expect(held()).toBe("clip")
    expect(showAll()).not.toBeInTheDocument()
    expect(
      within(planArea()).getByRole("button", { name: "Show more" })
    ).toBeInTheDocument()
  })

  it("lets the plan go once the cards below are off the screen", () => {
    layout.plan = 1000
    syncTo(800, { scroll: 400 })
    // Bonus raids is off the screen now, but its place without the hold is not.
    scrollTo(200)
    expect(held()).toBe("reserve")
    scrollTo(0)

    expect(held()).toBeUndefined()
  })

  it("lets the plan go when the page changes width", () => {
    syncTo(900)
    layout.width = 700
    act(() => onResize())

    expect(held()).toBeUndefined()
  })

  it("shows a list the player changed in full: Group by, daily energy, a first goal", () => {
    const update = syncTo(900)
    expect(held()).toBe("clip")
    act(() => {
      writePreference(storedPreference("dailies", "raidGrouping"), "upgrade")
    })
    expect(held()).toBeUndefined()

    layout.plan = 1200
    update(ready({ dailyEnergy: 500 }))
    expect(held()).toBeUndefined()

    layout.plan = 300
    update({ ...ready(), status: "no-goals" } as DailyRaidsViewModel)
    layout.plan = 900
    update(ready())
    expect(held()).toBeUndefined()
  })

  it("shows the first raids after a plan with nothing left in full", () => {
    const base = ready()
    const nothing = { ...base.bonus, entries: [] }
    syncTo(900, {
      from: ready({
        bonus: nothing,
        raidsLeftToday: nothing,
        today: { ...base.today, entries: [] },
      }),
    })

    expect(held()).toBeUndefined()
  })

  it("keeps the scroll position when a shorter plan ends the page above it", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    const { rerender } = renderDashboard(ready())
    scrollTo(400)
    layout.plan = 300
    // The browser has pulled the shorter page's scroll position up already.
    window.scrollY = 200
    rerender(<TodayDashboard raids={ready()} />)

    expect(planArea()).toHaveStyle({ minHeight: "500px" })
    expect(scroll).toHaveBeenCalledWith({ top: 400, behavior: "instant" })
  })

  it.each([
    { anchoring: false, scrolls: [[{ top: 1000, behavior: "instant" }]] },
    { anchoring: true, scrolls: [] },
  ])(
    "scrolls along with a plan that grew above the screen (scroll anchoring: $anchoring)",
    ({ anchoring, scrolls }) => {
      vi.stubGlobal("CSS", { supports: () => anchoring })
      const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
      const { rerender } = renderDashboard(ready())
      scrollTo(600)
      layout.plan = 900
      rerender(<TodayDashboard raids={ready()} />)

      expect(held()).toBeUndefined()
      expect(scroll.mock.calls).toEqual(scrolls)
    }
  )

  it("shows the whole list when keyboard focus reaches a row past its end", () => {
    syncTo(900)
    const strip = showAll()!.parentElement!
    const rows = within(planArea())
      .getAllByRole("button")
      .filter((button) => !strip.contains(button))
    const at = (element: HTMLElement, top: number) => {
      element.getBoundingClientRect = () => new DOMRect(0, top, 100, 40)
    }
    at(strip, 410)
    at(rows[0]!, 300)
    at(rows[1]!, 420)

    act(() => rows[0]!.focus())
    expect(held()).toBe("clip")
    act(() => showAll()!.focus())
    expect(held()).toBe("clip")
    act(() => rows[1]!.focus())
    expect(held()).toBeUndefined()
  })
})

describe("TodayDashboard at the daily reset", () => {
  it("opens Bonus raids on its top 3 again without starting the page over", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-23T23:59:30Z") })
    try {
      renderDashboard(ready())
      const page = screen.getByTestId("today-page")
      fireEvent.click(screen.getByRole("button", { name: "Show 1 more" }))
      expect(screen.getByTestId("raid-upgrade-g2-B4")).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(60_000)
      })

      expect(screen.queryByTestId("raid-upgrade-g2-B4")).not.toBeInTheDocument()
      // An open battle or material drawer belongs to the page, so it stays open.
      expect(screen.getByTestId("today-page")).toBe(page)
    } finally {
      vi.useRealTimers()
    }
  })
})
