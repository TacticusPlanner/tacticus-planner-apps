import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { setTestAuth } from "@/test/auth"
import { render, screen, waitFor, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import type { OffersForYouState } from "../../model/offers/use-offers-for-you"
import { OffersPage } from "./offers-page"

const captureEvent = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", async (original) => ({
  ...(await original<object>()),
  useAnalyticsActions: () => ({ captureEvent }),
}))

vi.mock("@/shared/tour", () => ({ useTourPageSteps: () => {} }))

/**
 * The signed-in player: goals need 40 Weirdboy shards, which they farm at 20 Blackstone each, and
 * energy costs them 0.5 Blackstone with 600 energy a day (300 Blackstone a day).
 */
const readyForYou = {
  status: "ready",
  context: {
    needs: new Map([["shards/orksWeirdboy", 40]]),
    bookXp: new Map(),
    ownedUnits: new Set(["blackHaarken"]),
    farmShardBs: (unitId) => (unitId === "orksWeirdboy" ? 20 : undefined),
    energyBs: 0.5,
    dailyEnergy: 600,
  },
} satisfies OffersForYouState

let forYouState: OffersForYouState = readyForYou

beforeEach(() => {
  forYouState = readyForYou
  captureEvent.mockClear()
})

vi.mock("../../model/offers/use-offers-for-you", () => ({
  useOffersForYou: () => forYouState,
}))

const reward = (
  type: string,
  amount: number,
  bs: number | null,
  basis: string,
  via: string | null = null
) => ({ type, min: amount, max: amount, bs, basis, via })

type TestOffer = {
  id: string
  category: string
  priceUsdCents: number
  eventKind: string | null
  eventNumber: number | null
  eventWeek: null
  rewards: ReturnType<typeof reward>[]
  valueBs: number
}

const offers: [TestOffer, TestOffer, TestOffer] = [
  {
    id: "realMoneyProduct_gems_004",
    category: "Blackstone",
    priceUsdCents: 1999,
    eventKind: null,
    eventNumber: null,
    eventWeek: null,
    rewards: [reward("gems", 2600, 1, "market")],
    valueBs: 2600,
  },
  {
    id: "realMoneyProduct_lhe_adventure_bundle_91",
    category: "LHE Offers",
    priceUsdCents: 1999,
    eventKind: "questEvent",
    eventNumber: 91,
    eventWeek: null,
    rewards: [
      reward("raidTicket", 20, 3, "market"),
      reward("stamina_lhe", 6, null, "unpriced"),
      reward("shards_orksWeirdboy", 102, 35, "market", "lhe_bundle_bonus"),
    ],
    valueBs: 3630,
  },
  {
    id: "product_bp_44",
    category: "Battle Pass",
    priceUsdCents: 999,
    eventKind: "battlePass",
    eventNumber: 44,
    eventWeek: null,
    rewards: [reward("gems", 8525, 1, "market", "battlePassPremium")],
    valueBs: 8525,
  },
]

/** Battle pass 44 is on now; Holidays starts later; Warp Surge is over. */
const calendar = (() => {
  const day = 86_400_000
  const at = (days: number) => new Date(Date.now() + days * day).toISOString()
  const row = (
    occurrenceId: string,
    definitionId: string,
    from: number,
    to: number,
    parameters: object | null = null
  ) => ({
    occurrenceId,
    definitionId,
    startUtc: at(from),
    endUtc: at(to),
    parameters,
  })
  return [
    row("bp", "battle-pass", -3, 30, {
      featuredCharacterId: "spaceWolfPriest",
    }),
    row("xh", "hse-xenos-hunt", 2, 5),
    row("ws", "hse-warp-surge", -20, -15),
  ]
})()

async function renderPage(
  path = "/library/offers",
  data: readonly object[] = offers
) {
  await seedGameCatalog({
    offers: data,
    "events-calendar": { "2026-12-22": calendar },
  })
  render(<OffersPage />, { route: "/library/offers", initialEntries: [path] })
}

const rows = () => screen.getAllByTestId("library-offer-row")
const rowIds = () => rows().map((row) => row.dataset.offerId)
const sectionNamed = (name: string) => screen.getByRole("region", { name })

const openSection = async (name: RegExp) => {
  await userEvent.click(await screen.findByRole("button", { name }))
}

/** A search for everything, which opens every section and up to three groups. */
const ALL = "/library/offers?q=product"

const pass44 = {
  ...offers[2],
  rewards: [
    reward("gems", 8525, 1, "market", "battlePassPremium"),
    reward("shards_spaceWolfPriest", 100, 0, "market"),
  ],
}

const saleWith = (
  id: string,
  priceUsdCents: number,
  rewards: ReturnType<typeof reward>[],
  extra: object = {}
) => ({
  id,
  category: "Blackstone",
  priceUsdCents,
  eventKind: null,
  eventNumber: null,
  eventWeek: null,
  rewards,
  valueBs: rewards.reduce((sum, { bs, min }) => sum + (bs ?? 0) * min, 0),
  ...extra,
})

describe("Library Offers", () => {
  it("opens on what is on now, folding what no event sells and what is over", async () => {
    await renderPage("/library/offers", [
      offers[0],
      pass44,
      saleWith("product_homescreen_event_xenos_hunt_bundle", 499, [
        reward("gems", 700, 1, "market"),
      ]),
      saleWith("product_homescreen_event_warp_surge_bundle", 499, [
        reward("gems", 700, 1, "market"),
      ]),
    ])
    await screen.findByTestId("library-offers-groups")
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      "On now",
      "Coming up",
      "Not tied to an event1 category",
      "Past events1 event",
    ])
    // Only the running event's offers show.
    expect(rowIds()).toEqual(["product_bp_44"])
    expect(sectionNamed("On now")).toHaveTextContent(
      /Battle pass 44.*Ends .* · 1 offer · up to 6\.8×/
    )

    await openSection(/^Past events/)
    await openSection(/^Warp Surge/)
    expect(rowIds()).toContain("product_homescreen_event_warp_surge_bundle")
  })

  it("shows a row's price, value for money and verdict", async () => {
    await renderPage(ALL)
    await screen.findAllByTestId("library-offers-list")
    const byId = new Map(rows().map((row) => [row.dataset.offerId, row]))
    // $9.99 for 8,525 Blackstone, worth $68.20 at 125 per dollar: 6.8×.
    const pass = byId.get("product_bp_44")
    expect(pass).toHaveTextContent("$9.99")
    expect(pass).toHaveTextContent("Great")
    expect(pass).toHaveTextContent("6.8×")
    expect(pass).not.toHaveTextContent("68.20")
    // The Quest bundle's token has no price.
    const bundle = byId.get("realMoneyProduct_lhe_adventure_bundle_91")
    expect(bundle).toHaveTextContent("at least 1.5×")
    expect(
      within(bundle as HTMLElement).queryByTestId("library-offer-verdict")
    ).toBeNull()
    expect(byId.get("realMoneyProduct_gems_004")).toHaveTextContent("Fair")
  })

  it("says an offer with no priced reward is not valued", async () => {
    await renderPage(ALL, [
      saleWith("product_legendary_event_pass_16", 999, [
        reward("legEcBonus", 1, null, "unpriced"),
      ]),
    ])
    const row = await screen.findByTestId("library-offer-row")
    expect(row).toHaveTextContent("Not valued")
    expect(row).not.toHaveTextContent("0.0×")
  })

  it("lists a deal once with its sizes, and shows each size in the details", async () => {
    const user = userEvent.setup()
    await renderPage(ALL, [
      saleWith("product_deal_LD", 499, [reward("gems", 700, 1, "market")]),
      saleWith("product_deal_HD", 1999, [reward("gems", 7800, 1, "market")]),
    ])
    const row = await screen.findByTestId("library-offer-row")
    expect(row).toHaveTextContent(
      "The game shows you one of these sizes: $4.99, $19.99"
    )
    expect(row).toHaveTextContent("1.1–3.1×")
    expect(row).toHaveTextContent("Depends on size")
    expect(row).toHaveTextContent("700–7,800")

    await user.click(row)
    const details = await screen.findByRole("dialog")
    expect(
      within(details).getByTestId("library-offer-summary")
    ).toHaveTextContent("Fair")
    await user.click(within(details).getByRole("combobox", { name: "Size" }))
    await user.click(await screen.findByRole("option", { name: "$19.99" }))
    expect(
      within(details).getByTestId("library-offer-summary")
    ).toHaveTextContent("Great")
    expect(details).toHaveTextContent("7,800")
  })

  it("names offers and categories in the player's words", async () => {
    await renderPage(ALL)
    await screen.findAllByTestId("library-offers-list")
    const text = screen.getByTestId("library-offers-groups")
    // The game's shop has no title for a battle pass outside its home screen carousel.
    expect(text).toHaveTextContent("Battle pass 44")
    // The game's own title, with the event that tells reruns apart.
    expect(text).toHaveTextContent("Zapspitta Quest Bundle (event 91)")
    expect(text).toHaveTextContent("Crate of Blackstone")
    expect(text).toHaveTextContent("Quest offers")
    expect(screen.getByTestId("library-offers-count")).toHaveTextContent(
      "3 of 3 offers in 3 groups"
    )
  })

  it("names a campaign offer by the game's title and its campaign and draws a drop table's game icon", async () => {
    await renderPage(ALL, [
      {
        id: "product_eventCampaign1_upgrades_m_epic_v3",
        category: "Campaign Bundles",
        priceUsdCents: 1399,
        eventKind: null,
        eventNumber: null,
        eventWeek: null,
        rewards: [
          {
            ...reward("UpgradesDeathGuardRank12C", 4, 354, "dropTable"),
            icon: "ui_icon_droptable_upgrade_craftable_rareToLegendary",
          },
        ],
        valueBs: 1416,
      },
    ])
    const row = await screen.findByTestId("library-offer-row")
    expect(row).toHaveTextContent(
      "Embrace Great Nurgle! (Adeptus Mechanicus, Epic, large)"
    )
    const icon = within(row).getByRole("img", {
      name: "Death Guard crafted upgrade for Silver III",
    })
    expect(icon.getAttribute("src")).toContain(
      "droptables/ui_icon_droptable_upgrade_craftable_rareToLegendary.webp"
    )
  })

  it("filters from one Filters button and counts what is set", async () => {
    const user = userEvent.setup()
    await renderPage("/library/offers", [offers[0], pass44, offers[1]])
    await screen.findByTestId("library-offers-groups")
    await user.click(screen.getByRole("button", { name: "Filters" }))
    await user.click(screen.getByRole("combobox", { name: "Category" }))
    await user.click(await screen.findByRole("option", { name: "Blackstone" }))
    expect(rowIds()).toEqual(["realMoneyProduct_gems_004"])
    expect(captureEvent).toHaveBeenCalledWith({
      type: "library_offers_filter_set",
      filter: "category",
    })

    await user.click(screen.getByRole("combobox", { name: "Category" }))
    await user.click(
      await screen.findByRole("option", { name: "All categories" })
    )
    await user.click(screen.getByRole("combobox", { name: "Reward" }))
    await user.click(await screen.findByRole("option", { name: "Orbs" }))
    expect(screen.getByTestId("library-offers-no-match")).toBeVisible()
    await user.click(screen.getByRole("combobox", { name: "Reward" }))
    await user.click(await screen.findByRole("option", { name: "All rewards" }))

    await user.click(screen.getByRole("combobox", { name: "Event" }))
    await user.click(await screen.findByRole("option", { name: "Quest event" }))
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])
    expect(captureEvent).toHaveBeenCalledTimes(3)
  })

  it("keeps the offers paying a unit's shards", async () => {
    const user = userEvent.setup()
    await renderPage("/library/offers?unit=orksWeirdboy")
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])

    await user.click(screen.getByRole("button", { name: "Filters, 1 active" }))
    await user.click(screen.getByRole("button", { name: "Clear unit" }))
    expect(screen.getByTestId("library-offers-count")).toHaveTextContent(
      "3 of 3 offers"
    )
  })

  it("searches reward types and events", async () => {
    await renderPage("/library/offers?q=weirdboy")
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])
  })

  it("names an event with its featured hero", async () => {
    await seedGameCatalog({
      characters: [{ id: "orksWeirdboy", name: "Zapspitta", faction: "Orks" }],
    })
    await renderPage(ALL)
    expect(
      await screen.findByRole("button", {
        name: /^Quest event 91 \(Zapspitta\)/,
      })
    ).toBeVisible()
  })

  it("keeps opened events open when the sort changes", async () => {
    const user = userEvent.setup()
    await renderPage()
    await openSection(/^Not tied to an event/)
    await openSection(/^Blackstone/)
    expect(rowIds()).toContain("realMoneyProduct_gems_004")
    await user.click(screen.getByRole("combobox", { name: /^Sort/ }))
    await user.click(await screen.findByRole("option", { name: "Price" }))
    expect(rowIds()).toContain("realMoneyProduct_gems_004")
  })

  it("lists today's free offers first and hides a calendar's other days", async () => {
    vi.useFakeTimers({
      now: Date.parse("2026-12-22T12:00:00Z"),
      toFake: ["Date"],
    })
    try {
      const door = (day: number, id: string, priceUsdCents: number) =>
        saleWith(
          `product_calendar_advent_2026_day_${day}_${id}`,
          priceUsdCents,
          [reward("gems", 1300, 1, "market")]
        )
      await renderPage("/library/offers", [
        door(22, "free", 0),
        door(22, "M1", 499),
        door(23, "M1", 499),
      ])
      const free = await screen.findByTestId("library-offers-free-today")
      expect(within(free).getByTestId("library-offer-row")).toHaveTextContent(
        "Free"
      )
      expect(rowIds()).toEqual([
        "product_calendar_advent_2026_day_22_free",
        "product_calendar_advent_2026_day_22_M1",
      ])
      expect(sectionNamed("On now")).toHaveTextContent("Day 22 of 24")
      await userEvent.click(
        screen.getByRole("button", { name: "Show 1 offer from other days" })
      )
      expect(rowIds()).toContain("product_calendar_advent_2026_day_23_M1")
    } finally {
      vi.useRealTimers()
    }
  })

  it("keeps today's offers on top when the other days are shown", async () => {
    vi.useFakeTimers({
      now: Date.parse("2026-12-22T12:00:00Z"),
      toFake: ["Date"],
    })
    try {
      const days = Array.from({ length: 12 }, (_, index) => index + 11)
      await renderPage(
        "/library/offers",
        days.map((day) =>
          saleWith(`product_calendar_advent_2026_day_${day}_M1`, 499, [
            reward("gems", 1300, 1, "market"),
          ])
        )
      )
      await userEvent.click(
        await screen.findByRole("button", {
          name: "Show 11 offers from other days",
        })
      )
      expect(rowIds()).toHaveLength(12)
      expect(rowIds()[0]).toBe("product_calendar_advent_2026_day_22_M1")
    } finally {
      vi.useRealTimers()
    }
  })

  it("lists an event's crates as one chain, with their cost and no verdict", async () => {
    const crate = (number: string, amount: number) =>
      saleWith(
        `product_hre_progress_chest_1_${number}`,
        0,
        [reward("gems", 700, 1, "market")],
        {
          category: "HRE Crates",
          eventKind: "heroReleaseEvent",
          eventNumber: 47,
          cost: { type: "hreCurrency", amount, bs: amount * 1.54 },
        }
      )
    await renderPage("/library/offers?q=hero+release", [
      crate("02", 120),
      crate("01", 100),
    ])
    const chain = await screen.findByTestId("library-offers-chests")
    expect(rowIds()).toEqual([
      "product_hre_progress_chest_1_01",
      "product_hre_progress_chest_1_02",
    ])
    expect(
      within(chain)
        .getAllByTestId("library-offer-chest-total")
        .map((total) => total.textContent)
    ).toEqual(["100 up to here", "220 up to here"])
    expect(within(chain).getAllByAltText("HRE currency")).toHaveLength(2)
    expect(
      screen.getByRole("button", { name: /Hero Release Event 47: crates/ })
    ).toHaveAccessibleName(/2 crates · ?HRE currency ?220 in total/)
    expect(screen.queryByTestId("library-offer-verdict")).toBeNull()
    await userEvent.click(rows()[0] as HTMLElement)
    const summary = await screen.findByTestId("library-offer-summary")
    expect(summary).toHaveTextContent("Price100")
    expect(summary).not.toHaveTextContent("Value for money")
    expect(screen.queryByTestId("library-offer-verdict")).toBeNull()
  })

  it("opens the few events a search finds, chests included", async () => {
    const event = { category: "HRE", eventKind: "heroReleaseEvent" } as const
    await renderPage(
      "/library/offers?q=hero+release",
      [46, 47].flatMap((eventNumber) => [
        saleWith(
          `product_hre_bundle_${eventNumber}`,
          499,
          [reward("gems", 1300, 1, "market")],
          { ...event, eventNumber }
        ),
        saleWith(
          `product_hre_progress_chest_${eventNumber - 45}_01`,
          0,
          [reward("gems", 700, 1, "market")],
          {
            ...event,
            eventNumber,
            cost: { type: "hreCurrency", amount: 100, bs: 154 },
          }
        ),
      ])
    )
    await screen.findAllByTestId("library-offers-chests")
    expect(rowIds()).toHaveLength(4)
  })

  it("finds an offer by the plural name its rewards show", async () => {
    await renderPage("/library/offers?q=Random+Legendary+items", [
      saleWith("product_items", 499, [
        reward("itemsLegendary", 4, 100, "market"),
      ]),
      saleWith("product_gems", 499, [reward("gems", 1300, 1, "market")]),
    ])
    expect(await screen.findByTestId("library-offer-row")).toHaveAttribute(
      "data-offer-id",
      "product_items"
    )
  })

  it("shows the year of a date outside the current one", async () => {
    vi.useFakeTimers({
      now: Date.parse("2027-01-05T12:00:00Z"),
      toFake: ["Date"],
    })
    try {
      await renderPage("/library/offers?q=advent", [
        saleWith("product_calendar_advent_2026_day_22_M1", 499, [
          reward("gems", 1300, 1, "market"),
        ]),
      ])
      expect(await screen.findByText(/Ended Dec \d+, 2026/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("explains an offer's value reward by reward", async () => {
    const user = userEvent.setup()
    await renderPage(ALL)
    const bundle = (await screen.findAllByTestId("library-offer-row")).find(
      (row) =>
        row.dataset.offerId === "realMoneyProduct_lhe_adventure_bundle_91"
    )
    if (!bundle) throw new Error("the Quest Bundle row is missing")
    await user.click(bundle)
    const details = await screen.findByRole("dialog")
    const lines = within(details).getAllByTestId("library-offer-reward")
    // Most valuable first, the unpriced token last.
    expect(lines.map((line) => line.dataset.basis)).toEqual([
      "market",
      "market",
      "unpriced",
    ])
    expect(lines[0]).toHaveTextContent(
      "Blackstone shop price · Bundle bonus, with 3 medals on every battle"
    )
    expect(lines[0]).toHaveTextContent("3,570")
    expect(lines[0]).toHaveTextContent("102 × 35")
    expect(lines[2]).toHaveTextContent("Unpriced")
    // The value moved here from the row.
    expect(
      within(details).getByTestId("library-offer-summary")
    ).toHaveTextContent("3,630")
    expect(captureEvent).toHaveBeenCalledWith({
      type: "library_offer_details_opened",
      prices: "list",
      eventKind: "quest",
      verdict: null,
    })
    expect(
      within(details).getByRole("link", { name: /^Open / })
    ).toHaveAttribute("href", expect.stringContaining("/library/"))
  })

  it("prices a Blackstone shop product by its cost, and a free track as free", async () => {
    await renderPage(ALL, [
      {
        id: "product_chest_mythic",
        category: "Blackstone Chests",
        priceUsdCents: 0,
        eventKind: null,
        eventNumber: null,
        eventWeek: null,
        rewards: [reward("chest_shop_mythic", 1, 7298, "chest")],
        valueBs: 7298,
        cost: { type: "gems", amount: 4999, bs: 4999 },
      },
      {
        id: "product_bp_44_free",
        category: "Battle Pass",
        priceUsdCents: 0,
        eventKind: "battlePass",
        eventNumber: 44,
        eventWeek: null,
        rewards: [reward("gems", 300, 1, "market", "battlePassFree")],
        valueBs: 300,
        cost: { type: "free", amount: 0, bs: 0 },
      },
    ])
    const rows = await screen.findAllByTestId("library-offer-row")
    const chest = rows.find(
      (row) => row.dataset.offerId === "product_chest_mythic"
    )
    const track = rows.find(
      (row) => row.dataset.offerId === "product_bp_44_free"
    )
    expect(chest).toHaveTextContent("Mythic Crate")
    expect(
      within(chest as HTMLElement).getByTestId("library-offer-cost")
    ).toHaveTextContent("4,999")
    expect(chest).toHaveTextContent("1.5×")
    expect(track).toHaveTextContent("Battle pass 44 free track")
    expect(track).toHaveTextContent("Free")
  })

  it("explains a subscription's daily delivery", async () => {
    const user = userEvent.setup()
    await renderPage(ALL, [
      {
        id: "realMoneyProduct_gemsDailyIncome_001",
        category: "Blackstone Subscription",
        priceUsdCents: 299,
        eventKind: null,
        eventNumber: null,
        eventWeek: null,
        rewards: [
          reward("gems", 200, 1, "market"),
          {
            ...reward("gems", 1800, 1, "market", "subscription_gems001"),
            days: 30,
          },
        ],
        valueBs: 2000,
        cost: null,
      },
    ])
    await user.click(await screen.findByTestId("library-offer-row"))
    const details = await screen.findByRole("dialog")
    const lines = within(details).getAllByTestId("library-offer-reward")
    expect(lines[0]).toHaveTextContent("1,800")
    expect(lines[0]).toHaveTextContent("60 a day for 30 days")
  })

  it("offers For you prices only when signed in", async () => {
    await renderPage("/library/offers?prices=forYou&q=product")
    await screen.findAllByTestId("library-offers-list")
    expect(screen.queryByTestId("library-offers-prices")).toBeNull()
    // Signed out, a For you link shows list values.
    expect(screen.queryByText("for you")).toBeNull()
    expect(screen.queryByTestId("library-offer-days")).toBeNull()
  })

  it("values offers for the signed-in player from the start", async () => {
    setTestAuth({ authenticated: true })
    const user = userEvent.setup()
    await renderPage(ALL)
    await screen.findAllByTestId("library-offers-list")
    expect(screen.getByRole("radio", { name: "For you" })).toBeChecked()

    // The bundle: 20 tickets × 3 = 60, then 40 needed shards × 20 + 62 spare × 8.75 = 1,342.5.
    const bundle = rows().find(
      (row) =>
        row.dataset.offerId === "realMoneyProduct_lhe_adventure_bundle_91"
    )
    if (!bundle) throw new Error("the Quest Bundle row is missing")
    expect(bundle).toHaveTextContent("for you")
    // 1,402.5 Blackstone over 300 a day.
    expect(within(bundle).getByTestId("library-offer-days")).toHaveTextContent(
      "4.7 days of energy"
    )

    await user.click(bundle)
    const details = await screen.findByRole("dialog")
    expect(details).toHaveTextContent("Blackstone value for you")
    expect(details).toHaveTextContent("1,403")
    const [shards] = within(details).getAllByTestId("library-offer-reward")
    expect(shards?.dataset.basis).toBe("goalAndSurplus")
    expect(shards).toHaveTextContent(
      "Your goals need 40 of 102 · the rest at the Rogue Trader rate"
    )
    expect(shards).toHaveTextContent("40 × 20 + 62 × 8.75")
    expect(
      within(details).getByRole("link", { name: "Open Quests" })
    ).toHaveAttribute("href", "/dailies/quest")
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("radio", { name: "List" }))
    expect(captureEvent).toHaveBeenCalledWith({
      type: "library_offers_prices_changed",
      prices: "list",
    })
    await waitFor(() => expect(screen.queryByText("for you")).toBeNull())
  })

  it("counts the unlock of a hero the player has for nothing", async () => {
    setTestAuth({ authenticated: true })
    await renderPage(ALL, [
      saleWith("product_campaign_unlock", 999, [
        reward("hero_blackHaarken", 1, 4550, "market"),
        reward("gems", 650, 1, "market"),
      ]),
    ])
    const row = await screen.findByTestId("library-offer-row")
    expect(row).toHaveTextContent("Owned")
    expect(row).toHaveTextContent("0.5×")
    expect(row).toHaveTextContent("Poor")
  })

  it("shows list prices and says so when the player's goals can't be read", async () => {
    setTestAuth({ authenticated: true })
    forYouState = { status: "error", retry: () => {} }
    await renderPage(ALL)
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "these are list prices"
    )
    expect(await screen.findAllByTestId("library-offer-row")).toHaveLength(3)
  })

  it("says rewards keep their list prices when no goal needs anything", async () => {
    setTestAuth({ authenticated: true })
    forYouState = {
      status: "ready",
      context: { ...readyForYou.context, needs: new Map() },
    }
    await renderPage(ALL)
    expect(await screen.findByTestId("library-offers-no-needs")).toBeVisible()
  })

  it("shows its empty state when the game data has no offers", async () => {
    await renderPage("/library/offers", [])
    expect(await screen.findByTestId("library-offers-empty")).toBeVisible()
  })
})
