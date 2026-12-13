import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { upgradeIdSchema } from "@workspace/game-domain"

import { render, screen } from "@/test/render"

import { UpgradeUsedBySection } from "./upgrade-used-by-section"

const upgrades = [
  {
    id: "bolt",
    label: "Bolt",
    rarity: "Common",
    stat: "Health",
    craftable: false,
    recipe: [],
    farmLocations: [],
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
]

const slots = (ids: string[]) => ids
const characters = [
  {
    id: "alpha",
    name: "Alpha",
    rankUpUpgrades: [
      {
        rank: "Stone1",
        upgradeIds: slots(["bolt", "x", "plate", "x", "x", "x"]),
      },
      { rank: "Iron1", upgradeIds: slots(["bolt", "x", "x", "x", "x", "x"]) },
    ],
  },
  {
    id: "bravo",
    name: "Bravo",
    rankUpUpgrades: [
      { rank: "Stone1", upgradeIds: slots(["x", "x", "x", "x", "bolt", "x"]) },
    ],
  },
  {
    id: "charlie",
    name: "Charlie",
    rankUpUpgrades: [
      { rank: "Stone1", upgradeIds: slots(["x", "x", "x", "x", "x", "x"]) },
    ],
  },
]

type Roster = { unitId: string; rank: string; appliedUpgradeSlots: number[] }[]
let roster: Roster | null = null
let catalogStatus: "ready" | "loading" | "error" = "ready"

vi.mock("@/shared/local-data", () => ({
  toById: <T extends { id: string }>(records: T[]) =>
    new Map(records.map((record) => [record.id, record])),
  useCatalogDataset: (
    key: string,
    select?: (records: unknown[]) => unknown
  ) => {
    if (catalogStatus !== "ready")
      return { status: catalogStatus, retry: vi.fn() }
    const records =
      key === "upgrades" ? upgrades : key === "characters" ? characters : []
    return {
      status: "ready",
      data: select ? select(records) : records,
      retry: vi.fn(),
    }
  },
  usePlayerChunk: (key: string, select?: (chunk: unknown) => unknown) => {
    const chunk = key === "characters" ? roster : null
    return {
      status: "ready",
      data: select ? select(chunk) : chunk,
      retry: vi.fn(),
    }
  },
}))

const bolt = upgradeIdSchema.parse("bolt")

const rows = () =>
  screen
    .queryAllByTestId("upgrade-used-by-character")
    .map((row) => row.getAttribute("aria-label"))

describe("UpgradeUsedBySection", () => {
  beforeEach(() => {
    roster = null
    catalogStatus = "ready"
  })

  it("lists every character, through crafted upgrades, without a roster", () => {
    render(<UpgradeUsedBySection materialId={bolt} />, { route: "/" })
    expect(screen.queryByTestId("upgrade-used-by-mode")).toBeNull()
    expect(screen.getByTestId("upgrade-used-by-count")).toHaveTextContent("2")
    // Alpha: Stone1 takes 1 bolt in a slot + 2 inside the plate, Iron1 takes 1.
    expect(rows()).toEqual([
      "Alpha, Stone I to Iron I, needs 4",
      "Bravo, Stone I, needs 1",
    ])
    expect(
      screen.getAllByTestId("upgrade-used-by-character")[0]
    ).toHaveAttribute("href", "/library/characters/alpha")
  })

  it("opens on the owned characters that still need it, and switches to all", async () => {
    roster = [
      { unitId: "alpha", rank: "Stone1", appliedUpgradeSlots: [0] },
      { unitId: "bravo", rank: "Iron1", appliedUpgradeSlots: [] },
    ]
    render(<UpgradeUsedBySection materialId={bolt} />, { route: "/" })
    expect(screen.getByTestId("upgrade-used-by-count")).toHaveTextContent("1")
    expect(rows()).toEqual(["Alpha, Stone I to Iron I, needs 3"])

    await userEvent.click(screen.getByRole("radio", { name: "All characters" }))
    expect(screen.getByTestId("upgrade-used-by-count")).toHaveTextContent("2")
    expect(rows()).toEqual([
      "Alpha, Stone I to Iron I, needs 4",
      "Bravo, Stone I, needs 1",
    ])
  })

  it("marks the characters the player doesn't own under All characters", async () => {
    roster = [{ unitId: "alpha", rank: "Stone1", appliedUpgradeSlots: [] }]
    render(<UpgradeUsedBySection materialId={bolt} />, { route: "/" })
    await userEvent.click(screen.getByRole("radio", { name: "All characters" }))
    expect(rows()).toEqual([
      "Alpha, Stone I to Iron I, needs 4",
      "Bravo, not owned, Stone I, needs 1",
    ])
  })

  it("says when none of the player's characters still need it", () => {
    roster = [{ unitId: "alpha", rank: "Gold1", appliedUpgradeSlots: [] }]
    render(<UpgradeUsedBySection materialId={bolt} />, { route: "/" })
    expect(
      screen.getByText("None of your characters still need it.")
    ).toBeInTheDocument()
  })

  it("offers a retry when the catalog can't be read", () => {
    catalogStatus = "error"
    render(<UpgradeUsedBySection materialId={bolt} />, { route: "/" })
    expect(screen.getByRole("alert")).toBeInTheDocument()
  })
})
