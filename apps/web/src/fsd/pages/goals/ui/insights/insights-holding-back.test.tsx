import { render, screen, within } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { upgradeIdSchema } from "@workspace/game-domain"

import { battle, ready } from "@/test/fixtures/daily-raids"

const leftOut = vi.hoisted(() => ({ paths: [] as object[] }))

vi.mock(
  "@/features/goal-planning/model/unlock-paths/use-farm-unlock-paths",
  () => ({
    useFarmUnlockPaths: () => (resourceId: string) =>
      resourceId === "mat1"
        ? [
            ...leftOut.paths,
            {
              kind: "campaign",
              battleId: "elite2-22",
              battlesToGo: 8,
              prerequisiteBattles: 0,
              lockReasons: [],
              started: true,
              campaignName: "Fall of Cadia",
              difficultyLabel: "Elite",
              nodeLabel: "Elite 23",
            },
            {
              kind: "campaign",
              battleId: "elite3-4",
              battlesToGo: 3,
              prerequisiteBattles: 2,
              lockReasons: [],
              started: false,
              campaignName: "Octarius",
              difficultyLabel: "Elite",
              nodeLabel: "Elite 5",
            },
            {
              kind: "event",
              battleId: "event1-3",
              campaignName: "Death Guard",
              nodeLabel: "3",
            },
          ]
        : [],
  })
)

// The plan run a material's details read once opened.
vi.mock("@/features/daily-raids/model/use-daily-raids", () => ({
  useDailyRaids: () =>
    ready({
      sourcesByResource: new Map([
        ["mat2", { battleIds: [battle], shops: [] }],
      ]),
    }),
}))

// Material Two is a known Rare upgrade; Material One isn't in the catalog yet.
vi.mock("@/features/goal-planning", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/features/goal-planning")>()
  return {
    ...original,
    useGoalCatalog: () => ({
      ...original.useGoalCatalog(),
      upgradesById: new Map([
        ["mat2", { id: "mat2", rarity: "Rare", crafted: false }],
      ]),
    }),
  }
})

import { InsightsHoldingBack } from "./insights-holding-back"

const goalInfoById = new Map([
  ["g1", { entityType: "Character", entityId: "unit-a", goalType: "Rank" }],
  ["g2", { entityType: "Character", entityId: "unit-b", goalType: "Rank" }],
])

describe("InsightsHoldingBack", () => {
  it("lists blockers with the goals they stop, then bottlenecks with energy, days and units", async () => {
    render(
      <InsightsHoldingBack
        blockers={[
          {
            key: "NoFarmLocation:mat1",
            reason: "NoFarmLocation",
            resourceId: upgradeIdSchema.parse("mat1"),
            label: "Material One",
            remaining: 3,
            goalIds: ["g1"],
          },
        ]}
        bottlenecks={[
          {
            id: upgradeIdSchema.parse("mat2"),
            label: "Material Two",
            count: 12,
            energyToClear: 600,
            days: 600 / 288,
            goalIds: ["g1", "g2"],
          },
        ]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[]}
      />,
      { route: "/plan/insights" }
    )

    const blockers = screen.getByRole("list", { name: "Can't be farmed" })
    expect(blockers).toHaveTextContent("Material One ×3")
    expect(within(blockers).getByRole("link")).toHaveAttribute(
      "href",
      "/plan/goals?goal=g1"
    )
    // How to unblock it: the closest locked nodes, then a count of the rest.
    const unlocks = within(blockers).getByRole("list", { name: "Unlocks at" })
    expect(unlocks).toHaveTextContent(
      "Fall of Cadia Elite 23 · 8 battles to go"
    )
    expect(unlocks).toHaveTextContent(
      "Octarius Elite 5 · not started, 5 battles to go"
    )
    // The reason is said once for the section, not on each row.
    expect(blockers).not.toHaveTextContent("No accessible farming location")
    expect(
      screen.getByText(
        "No accessible farming location provides a required resource."
      )
    ).toBeInTheDocument()
    // The rest of the locations open in place.
    await userEvent.click(
      within(blockers).getByRole("button", { name: "+1 more location" })
    )
    expect(unlocks).toHaveTextContent(
      "Death Guard 3 · during the campaign event"
    )
    expect(
      within(blockers).getByRole("button", { name: "Show fewer" })
    ).toHaveAttribute("aria-expanded", "true")

    const bottleneck = within(
      screen.getByRole("list", { name: "Bottlenecks" })
    ).getByTestId("insights-bottleneck")
    expect(bottleneck).toHaveTextContent("Material Two ×12")
    expect(bottleneck).toHaveTextContent("600·3 days")
    const needs = within(bottleneck).getByRole("list", { name: "Needed for" })
    expect(
      within(needs)
        .getAllByRole("link")
        .map((link) => link.textContent)
    ).toEqual(["unit-a · Rank", "unit-b · Rank"])
  })

  it("says a battle Raidable only left out needs 3 medals", () => {
    leftOut.paths = [
      {
        kind: "medals",
        battleId: "elite4-9",
        campaignName: "Saim-Hann",
        difficultyLabel: "Elite",
        nodeLabel: "Elite 10",
      },
    ]
    render(
      <InsightsHoldingBack
        blockers={[
          {
            key: "NoFarmLocation:mat1",
            reason: "NoFarmLocation",
            resourceId: upgradeIdSchema.parse("mat1"),
            label: "Material One",
            remaining: 3,
            goalIds: ["g1"],
          },
        ]}
        bottlenecks={[]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[]}
      />,
      { route: "/plan/insights" }
    )
    expect(
      screen.getByRole("list", { name: "Unlocks at" }).firstElementChild
    ).toHaveTextContent("Saim-Hann Elite 10 · needs 3 medals")
    leftOut.paths = []
  })

  it("points a blocked unit's shards at the goal's Shops and Onslaught sources", () => {
    render(
      <InsightsHoldingBack
        blockers={[
          {
            key: "NoFarmLocation:shard:custoBladeChampion",
            reason: "NoFarmLocation",
            resourceId: "shard:custoBladeChampion",
            label: "Kariyan shards",
            remaining: 40,
            goalIds: ["g1"],
          },
          {
            key: "NoFarmLocation:mat1",
            reason: "NoFarmLocation",
            resourceId: upgradeIdSchema.parse("mat1"),
            label: "Material One",
            remaining: 3,
            goalIds: ["g2"],
          },
        ]}
        bottlenecks={[]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[]}
      />,
      { route: "/plan/insights" }
    )

    // Only the shard row gets the hint, not the upgrade material's.
    const hints = screen.getAllByTestId("insights-blocker-shard-sources-hint")
    expect(hints).toHaveLength(1)
    expect(hints[0]).toHaveTextContent(
      "Get these shards from a shop or Onslaught? Turn that source on under Acquisition sources in Edit goal."
    )
  })

  it("says so when nothing holds the plan back", () => {
    render(
      <InsightsHoldingBack
        blockers={[]}
        bottlenecks={[]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[]}
      />
    )

    expect(
      screen.getByText("Nothing is holding these goals back.")
    ).toBeInTheDocument()
  })

  it("opens where to farm a bottleneck from its icon", async () => {
    const user = userEvent.setup()
    render(
      <InsightsHoldingBack
        blockers={[]}
        bottlenecks={[
          {
            id: upgradeIdSchema.parse("mat2"),
            label: "Material Two",
            count: 12,
            energyToClear: 600,
            days: 600 / 288,
            goalIds: ["g1"],
          },
        ]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[
          {
            id: upgradeIdSchema.parse("mat2"),
            label: "Material Two",
            rarity: "Rare",
            required: 12,
            missing: 12,
            energyToClear: 600,
            days: 600 / 288,
            plan: { status: "Blocked", reason: "NoFarmLocation" },
            goalIds: ["g1"],
          },
        ]}
      />,
      { route: "/plan/insights" }
    )

    await user.click(screen.getByRole("button", { name: "Material Two" }))
    const details = await screen.findByRole("dialog", { name: "Material Two" })
    // Where it drops, and the page's own plan line rather than the run's.
    expect(
      within(details).getByRole("list", { name: "Campaigns" })
    ).toHaveTextContent("Indomitus")
    expect(details).toHaveTextContent("In your plan: can't be farmed")
  })

  it("keeps a plain icon for a material the catalog doesn't know", () => {
    render(
      <InsightsHoldingBack
        blockers={[
          {
            key: "NoFarmLocation:mat1",
            reason: "NoFarmLocation",
            resourceId: upgradeIdSchema.parse("mat1"),
            label: "Material One",
            remaining: 3,
            goalIds: ["g1"],
          },
        ]}
        bottlenecks={[]}
        goalInfoById={goalInfoById}
        projectId={null}
        upgrades={[]}
      />,
      { route: "/plan/insights" }
    )

    expect(
      screen.queryByRole("button", { name: "Material One" })
    ).not.toBeInTheDocument()
  })
})
