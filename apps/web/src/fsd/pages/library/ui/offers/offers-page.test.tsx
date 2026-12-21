import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { setTestAuth } from "@/test/auth"
import { render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import type { OffersForYouState } from "../../model/offers/use-offers-for-you"
import { OffersPage } from "./offers-page"

vi.mock("@/shared/tour", () => ({ useTourPageSteps: () => {} }))

/**
 * The signed-in player: goals need 40 Weirdboy shards, which they farm at 20 Blackstone each, and
 * energy costs them 0.5 Blackstone with 600 energy a day (300 Blackstone a day).
 */
const forYouState: OffersForYouState = {
  status: "ready",
  context: {
    shardNeeds: new Map([["orksWeirdboy", 40]]),
    farmShardBs: (unitId) => (unitId === "orksWeirdboy" ? 20 : undefined),
    energyBs: 0.5,
    dailyEnergy: 600,
  },
}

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

const offers = [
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

async function renderPage(
  path = "/library/offers",
  data: readonly object[] = offers
) {
  await seedGameCatalog({ offers: data })
  render(<OffersPage />, { route: "/library/offers", initialEntries: [path] })
}

const rowIds = () =>
  screen.getAllByTestId("library-offer-row").map((row) => row.dataset.offerId)

describe("Library Offers", () => {
  it("lists offers by value for money with price, value and multiple", async () => {
    await renderPage()
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual([
      "product_bp_44",
      "realMoneyProduct_lhe_adventure_bundle_91",
      "realMoneyProduct_gems_004",
    ])
    const pass = screen.getAllByTestId("library-offer-row")[0]
    // $9.99 for 8,525 Blackstone, worth $65.58 at 130 per dollar: 6.6×.
    expect(pass).toHaveTextContent("$9.99")
    expect(pass).toHaveTextContent("8,525")
    expect(pass).toHaveTextContent("worth $65.58")
    expect(pass).toHaveTextContent("6.6×")
    expect(screen.getAllByTestId("library-offer-row")[1]).toHaveTextContent(
      "1 reward unpriced"
    )
  })

  it("names offers and categories in the player's words", async () => {
    await renderPage()
    await screen.findAllByTestId("library-offers-list")
    const [pass, bundle, blackstone] =
      screen.getAllByTestId("library-offer-row")
    // The game's shop has no title for a battle pass outside its home screen carousel.
    expect(pass).toHaveTextContent("Battle pass 44")
    expect(pass).toHaveTextContent("value for money")
    // The game's own title, with the event that tells reruns apart.
    expect(bundle).toHaveTextContent("Zapspitta Quest Bundle (event 91)")
    expect(blackstone).toHaveTextContent("Crate of Blackstone")
    expect(bundle).toHaveTextContent("Quest offers")
    expect(screen.getByTestId("library-offers-count")).toHaveTextContent(
      "3 of 3 offers in 3 groups"
    )
  })

  it("names a campaign offer by the game's title and its campaign and draws a drop table's game icon", async () => {
    await renderPage("/library/offers", [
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

  it("sorts the offers within a group and keeps one category", async () => {
    const user = userEvent.setup()
    const pass = offers[2] as (typeof offers)[number]
    await renderPage("/library/offers?sort=price", [
      ...offers,
      {
        ...pass,
        id: "product_bp_44_ep",
        priceUsdCents: 2399,
        valueBs: 9000,
      },
    ])
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual([
      "product_bp_44_ep",
      "product_bp_44",
      "realMoneyProduct_lhe_adventure_bundle_91",
      "realMoneyProduct_gems_004",
    ])

    await user.click(screen.getByRole("combobox", { name: "Category" }))
    await user.click(await screen.findByRole("option", { name: "Blackstone" }))
    expect(rowIds()).toEqual(["realMoneyProduct_gems_004"])
  })

  it("groups offers by event under a heading per kind of event, offers no event sells last by category", async () => {
    await renderPage()
    const kinds = await screen.findAllByTestId("library-offers-kind")
    expect(
      kinds.map(
        (kind) => within(kind).getByRole("heading", { level: 2 }).textContent
      )
    ).toEqual(["Battle passes", "Quest events", "Not tied to an event"])
    const sections = screen.getAllByTestId("library-offers-group-section")
    expect(
      sections.map(
        (section) =>
          within(section).getByRole("heading", { level: 3 }).textContent
      )
    ).toEqual([
      expect.stringContaining("Battle pass 44"),
      expect.stringContaining("Quest event 91"),
      expect.stringContaining("Blackstone"),
    ])
    expect(sections[0]).toHaveTextContent("1 offer · up to 6.6×")
  })

  it("closes the groups when there are many and opens one on click", async () => {
    const user = userEvent.setup()
    const pass = offers[2] as (typeof offers)[number]
    await renderPage("/library/offers", [
      ...offers,
      { ...pass, id: "product_bp_43", eventNumber: 43 },
    ])
    const sections = await screen.findAllByTestId(
      "library-offers-group-section"
    )
    expect(sections).toHaveLength(4)
    expect(screen.queryByTestId("library-offer-row")).toBeNull()

    await user.click(
      within(sections[2] as HTMLElement).getByRole("button", {
        name: /Quest event 91/,
      })
    )
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])
  })

  it("keeps one kind of event and finds events by name", async () => {
    const user = userEvent.setup()
    await renderPage("/library/offers?q=quest%20event")
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])

    await user.clear(screen.getByRole("searchbox"))
    await user.click(screen.getByRole("combobox", { name: "Event" }))
    await user.click(
      await screen.findByRole("option", { name: "Not tied to an event" })
    )
    expect(rowIds()).toEqual(["realMoneyProduct_gems_004"])
  })

  it("names an event with its featured hero", async () => {
    await seedGameCatalog({
      characters: [{ id: "orksWeirdboy", name: "Zapspitta", faction: "Orks" }],
    })
    await renderPage()
    const sections = await screen.findAllByTestId(
      "library-offers-group-section"
    )
    expect(
      within(sections[1] as HTMLElement).getByRole("heading", { level: 3 })
    ).toHaveTextContent("Quest event 91 (Zapspitta)")
  })

  it("keeps the offers paying a unit's shards", async () => {
    const user = userEvent.setup()
    await renderPage("/library/offers?unit=orksWeirdboy")
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])

    await user.click(screen.getByRole("button", { name: "Clear unit" }))
    expect(rowIds()).toHaveLength(3)
  })

  it("keeps the offers paying a kind of reward", async () => {
    const user = userEvent.setup()
    const gems = offers[0] as (typeof offers)[number]
    await renderPage("/library/offers", [
      ...offers,
      {
        ...gems,
        id: "realMoneyProduct_orbs_001",
        rewards: [
          reward("heroAscensionOrbsLegendaryImperial", 5, 120, "market"),
        ],
      },
    ])
    await screen.findAllByTestId("library-offers-list")
    await user.click(screen.getByRole("combobox", { name: "Reward" }))
    await user.click(await screen.findByRole("option", { name: "Orbs" }))
    expect(rowIds()).toEqual(["realMoneyProduct_orbs_001"])
  })

  it("searches reward types", async () => {
    await renderPage("/library/offers?q=weirdboy")
    await screen.findAllByTestId("library-offers-list")
    expect(rowIds()).toEqual(["realMoneyProduct_lhe_adventure_bundle_91"])
  })

  it("explains an offer's value reward by reward", async () => {
    const user = userEvent.setup()
    await renderPage()
    const [, bundle] = await screen.findAllByTestId("library-offer-row")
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
  })

  it("prices a Blackstone shop product by its cost, and a free track as free", async () => {
    await renderPage("/library/offers", [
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
    await renderPage("/library/offers", [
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
    await renderPage("/library/offers?prices=forYou")
    await screen.findAllByTestId("library-offers-list")
    expect(screen.queryByTestId("library-offers-prices")).toBeNull()
    // Signed out, a For you link shows list values.
    expect(screen.getAllByTestId("library-offer-row")[1]).toHaveTextContent(
      "3,630"
    )
    expect(screen.queryByTestId("library-offer-days")).toBeNull()
  })

  it("values offers for the signed-in player", async () => {
    setTestAuth({ authenticated: true })
    const user = userEvent.setup()
    await renderPage()
    await screen.findAllByTestId("library-offers-list")
    await user.click(screen.getByRole("radio", { name: "For you" }))

    // The bundle: 20 tickets × 3 = 60, then 40 needed shards × 20 + 62 spare × 8.75 = 1,342.5.
    const bundle = (await screen.findAllByTestId("library-offer-row")).find(
      (row) =>
        row.dataset.offerId === "realMoneyProduct_lhe_adventure_bundle_91"
    )
    if (!bundle) throw new Error("the Quest Bundle row is missing")
    expect(bundle).toHaveTextContent("1,403")
    // 1,402.5 Blackstone over 300 a day.
    expect(within(bundle).getByTestId("library-offer-days")).toHaveTextContent(
      "4.7 days of energy"
    )

    await user.click(bundle)
    const details = await screen.findByRole("dialog")
    expect(details).toHaveTextContent("Blackstone value for you")
    const [shards] = within(details).getAllByTestId("library-offer-reward")
    expect(shards?.dataset.basis).toBe("goalAndSurplus")
    expect(shards).toHaveTextContent(
      "Your goals need 40 · the rest at the Rogue Trader rate"
    )
    expect(shards).toHaveTextContent("40 × 20 + 62 × 8.75")
  })

  it("shows its empty state when the game data has no offers", async () => {
    await renderPage("/library/offers", [])
    expect(await screen.findByTestId("library-offers-empty")).toBeVisible()
  })
})
