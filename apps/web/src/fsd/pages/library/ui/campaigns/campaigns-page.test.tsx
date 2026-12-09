import userEvent from "@testing-library/user-event"
import { useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"

import { CampaignsPage } from "./campaigns-page"

vi.mock("@/shared/tour", () => ({ useTourPageSteps: () => {} }))

function Location() {
  const location = useLocation()
  return (
    <output data-testid="location">{`${location.pathname}${location.search}`}</output>
  )
}

const definition = (groupId: string, types: string[], releaseType: string) => ({
  groupId,
  faction: "Ultramarines",
  releaseType,
  coreCharacters: [],
  types,
  battleIds: [],
  requiredCampaignGroupId: null,
})

const battle = (
  id: string,
  campaignGroupId: string,
  type: string,
  battleIndex: number,
  overrides: Record<string, unknown> = {}
) => ({
  id,
  campaignGroupId,
  type,
  challenge: false,
  energyCost: 6,
  nodeNumber: battleIndex + 1,
  battleIndex,
  slots: 5,
  dailyAttempts: 10,
  rewards: {
    guaranteed: [{ id: "gold", min: 40, max: 66 }],
    potential: [],
    medals: [],
    milestones: [],
  },
  enemyPower: 1234,
  alliesAlliance: "Imperial",
  alliesFactions: ["Ultramarines"],
  enemiesAlliances: ["Chaos"],
  enemiesFactions: ["BlackLegion"],
  enemiesTotal: 3,
  enemiesTypes: ["Traitor Guardsman"],
  detailedEnemyTypes: [
    {
      id: "blackNpc3TraitorGuardsman",
      name: "Traitor Guardsman",
      count: 3,
      stars: 2,
      rank: "Iron1",
    },
  ],
  lightningVictoryTurns: null,
  ...overrides,
})

async function renderPage(entry: string) {
  await seedGameCatalog({
    "campaign-definitions": [
      definition("campaign1", ["Standard"], "standard"),
      definition("elite1", ["Elite"], "standard"),
      definition("eventCampaign4", ["Standard", "Extremis"], "event"),
    ],
    "campaign-battles": [
      battle("I01", "campaign1", "Standard", 0, {
        rewards: {
          guaranteed: [
            { id: "gold", min: 40, max: 66 },
            { id: "shards_ultraInceptorSgt", min: 15, max: 15 },
          ],
          potential: [],
          medals: [],
          milestones: [],
        },
      }),
      battle("I02", "campaign1", "Standard", 1, {
        energyCost: 3,
        boss: "necroWarden",
      }),
      battle("I03", "campaign1", "Standard", 2, {
        rewards: {
          guaranteed: [{ id: "shards_ultraInceptorSgt", min: 1, max: 1 }],
          potential: [
            {
              id: "shards_ultraInceptorSgt",
              chanceId: "shards_elite",
              rewardKind: "shards",
              numerator: 4,
              denominator: 7,
              effectiveRate: 0.57,
            },
          ],
          medals: [],
          milestones: [],
        },
      }),
      battle("IE01", "elite1", "Elite", 0),
      battle("DGS01", "eventCampaign4", "Standard", 0, { rarityCap: "Common" }),
      battle("DGS02", "eventCampaign4", "Standard", 1, { rarityCap: "Common" }),
      battle("DGS03", "eventCampaign4", "Standard", 2, {
        rarityCap: "Uncommon",
      }),
      battle("DGE01", "eventCampaign4", "Extremis", 0),
    ],
    npcs: [],
  })
  return render(
    <>
      <CampaignsPage />
      <Location />
    </>,
    { route: "/library/campaigns/:entityId?", initialEntries: [entry] }
  )
}

describe("CampaignsPage", () => {
  beforeEach(() => {
    setViewportWidth(1280)
  })

  it("lists the campaigns, then the campaign events, each linking to its page", async () => {
    await renderPage("/library/campaigns")
    const campaigns = await screen.findByRole("region", {
      name: "Standing campaigns",
    })
    expect(
      within(campaigns)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/library/campaigns/campaign1", "/library/campaigns/elite1"])
    expect(within(campaigns).getByText("3 battles")).toBeInTheDocument()
    const events = screen.getByRole("region", { name: "Campaign events" })
    expect(
      within(events)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual([
      "/library/campaigns/eventCampaign4-standard",
      "/library/campaigns/eventCampaign4-extremis",
    ])
  })

  it("shows a campaign's battles and opens one in the battle dialog", async () => {
    const user = userEvent.setup()
    await renderPage("/library/campaigns/campaign1")
    const battles = await screen.findByRole("region", { name: "Battles" })
    const links = within(battles).getAllByRole("link")
    const first = links[0] as HTMLElement
    const second = links[1] as HTMLElement
    // The energy most battles cost is in the header; a battle that costs something else shows its own.
    expect(screen.getByTestId("campaign-energy")).toHaveTextContent(
      "6 energy per battle"
    )
    expect(first).toHaveTextContent("Battle 1")
    // A guaranteed drop's count sits on its icon.
    expect(within(first).getByTestId("battle-drop-amount")).toHaveTextContent(
      "×15"
    )
    expect(first).toHaveTextContent("15 guaranteed")
    expect(first).not.toHaveTextContent("energy")
    expect(first).toHaveTextContent("Enemy power 1,234")
    expect(first).toHaveTextContent("5 unit slots")
    // A single enemy type still shows its count.
    expect(first).toHaveTextContent("×3")
    expect(second).toHaveTextContent("Battle 2")
    expect(second).toHaveTextContent("Gold only")
    expect(second).toHaveTextContent("3 energy")
    // The node frame: round, with laurels and the boss's portrait on a boss battle.
    expect(within(first).getByTestId("battle-node")).toHaveAttribute(
      "data-kind",
      "standard"
    )
    expect(within(second).getByTestId("battle-node")).toHaveAttribute(
      "data-kind",
      "boss"
    )
    // A guaranteed drop with a chance of one more says so, not "1 Name +57%".
    const third = links[2] as HTMLElement
    expect(within(third).getByTestId("battle-drop-amount")).toHaveTextContent(
      "×1"
    )
    expect(third).toHaveTextContent("57% for +1")
    expect(third).toHaveTextContent("1 guaranteed, 57% chance of one more")
    expect(screen.getByTestId("unit-nav-position")).toHaveTextContent("1 of 4")

    await user.click(first)
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/library/campaigns/campaign1?battle=I01"
    )
    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("Indomitus")
    expect(await within(dialog).findByText("Enemies")).toBeInTheDocument()

    // Previous / Next step through the campaign's battles in play order.
    const stepper = within(dialog).getByTestId("campaign-battle-stepper")
    expect(stepper).toHaveTextContent("1 of 3")
    expect(
      within(stepper).getByRole("button", { name: "Previous battle" })
    ).toBeDisabled()
    await user.click(
      within(stepper).getByRole("button", { name: "Next battle" })
    )
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/library/campaigns/campaign1?battle=I02"
    )
    expect(stepper).toHaveTextContent("2 of 3")

    await user.keyboard("{Escape}")
    expect(screen.getByTestId("location")).toHaveTextContent(
      /^\/library\/campaigns\/campaign1$/
    )
  })

  it("splits a campaign event's battles into rarity-cap sections", async () => {
    await renderPage("/library/campaigns/eventCampaign4-standard")
    const battles = await screen.findByRole("region", { name: "Battles" })
    const sections = within(battles).getAllByTestId("campaign-battle-section")
    expect(
      sections.map((section) => [
        section.getAttribute("data-rarity-cap"),
        within(section).getByRole("heading").textContent,
        within(section).getAllByRole("link").length,
      ])
    ).toEqual([
      ["Common", "Units up to Common", 2],
      ["Uncommon", "Units up to Uncommon", 1],
    ])
  })

  it("draws storyline battles without rarity sections", async () => {
    await renderPage("/library/campaigns/campaign1")
    const battles = await screen.findByRole("region", { name: "Battles" })
    expect(within(battles).queryByRole("heading")).not.toBeInTheDocument()
  })

  it("goes back to the list for a campaign the catalog doesn't have", async () => {
    await renderPage("/library/campaigns/campaign9")
    expect(await screen.findByTestId("campaigns-list")).toBeInTheDocument()
    expect(screen.getByTestId("location")).toHaveTextContent(
      /^\/library\/campaigns$/
    )
  })
})
