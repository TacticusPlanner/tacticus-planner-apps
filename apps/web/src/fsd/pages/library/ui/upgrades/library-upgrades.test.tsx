import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import { UpgradesListPage } from "./upgrades-list-page"

vi.mock("@/shared/tour", () => ({ useTourPageSteps: () => {} }))

const upgrades = [
  {
    id: "bolt",
    label: "Bolt",
    rarity: "Common",
    stat: "Health",
    craftable: false,
    recipe: [],
    farmLocations: [
      {
        battleId: "campaign1-3",
        guaranteed: false,
        effectiveRate: 0.5,
        numerator: null,
        denominator: null,
        isMythic: false,
      },
    ],
  },
  {
    id: "plate",
    label: "Plate",
    rarity: "Uncommon",
    stat: "Armour",
    craftable: true,
    recipe: [{ material: "bolt", count: 2 }],
    farmLocations: [],
  },
  {
    id: "soon",
    label: "Coming soon",
    rarity: "Common",
    stat: "Health",
    craftable: false,
    recipe: [],
    farmLocations: [],
  },
]

const battles = [
  {
    id: "campaign1-3",
    campaignGroupId: "campaign1",
    type: "Standard",
    challenge: false,
    nodeNumber: 3,
    battleIndex: 3,
    energyCost: 6,
    dailyAttempts: 3,
  },
]

const characters = [
  {
    id: "ultraTitus",
    name: "Titus",
    rankUpUpgrades: [
      { rank: "Stone1", upgradeIds: ["plate", "x", "bolt", "x", "x", "x"] },
    ],
  },
]

async function renderPage(path = "/library/upgrades") {
  await seedGameCatalog({
    upgrades,
    characters,
    "campaign-battles": battles,
  })
  render(<UpgradesListPage />, {
    route: "/library/upgrades",
    initialEntries: [path],
  })
}

describe("Library Upgrades", () => {
  it("lists every material by rarity without placeholders and filters by kind", async () => {
    const user = userEvent.setup()
    await renderPage()
    const list = await screen.findByTestId("library-upgrades-list")
    expect(
      within(list)
        .getAllByTestId("library-upgrade-tile")
        .map((tile) => tile.dataset.upgradeId)
    ).toEqual(["plate", "bolt"])

    await user.click(screen.getByRole("button", { name: "Filters" }))
    await user.click(await screen.findByRole("combobox", { name: "Kind" }))
    await user.click(await screen.findByRole("option", { name: "Crafted" }))
    expect(
      screen
        .getAllByTestId("library-upgrade-tile")
        .map((tile) => tile.dataset.upgradeId)
    ).toEqual(["plate"])
  })

  it("opens a material's recipe and the characters that use it", async () => {
    const user = userEvent.setup()
    await renderPage()
    await user.click(await screen.findByRole("button", { name: "Plate" }))
    const details = await screen.findByRole("dialog")
    const traits = within(details).getByTestId("upgrade-material-traits")
    expect(traits).toHaveTextContent("UncommonArmourCrafted")
    // Rarity and stat each lead with their game icon.
    expect(within(traits).getAllByRole("presentation")).toHaveLength(2)
    expect(
      within(details).getByTestId("library-upgrade-recipe")
    ).toHaveTextContent("2 ×Bolt")
    expect(
      within(details).getByTestId("library-upgrade-recipe")
    ).not.toHaveTextContent("have")
    // 2 Bolts at 12 energy a drop.
    expect(
      await within(details).findByTestId("upgrade-material-craft-energy")
    ).toHaveTextContent("24 energy to farm its parts")
    expect(
      await within(details).findByTestId("upgrade-used-by-character")
    ).toHaveAttribute("href", "/library/characters/ultraTitus")
  })

  it("opens a basic material's farm spots from the URL", async () => {
    await renderPage("/library/upgrades?material=bolt")
    const details = await screen.findByRole("dialog")
    expect(
      await within(details).findByText("12 energy each")
    ).toBeInTheDocument()
    // Bolt: 1 in a slot + 2 inside the Plate.
    expect(
      await within(details).findByTestId("upgrade-used-by-character")
    ).toHaveTextContent("×3")
  })

  it("opens nothing for a placeholder or unknown material in the URL", async () => {
    await renderPage("/library/upgrades?material=soon")
    await screen.findByTestId("library-upgrades-list")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
