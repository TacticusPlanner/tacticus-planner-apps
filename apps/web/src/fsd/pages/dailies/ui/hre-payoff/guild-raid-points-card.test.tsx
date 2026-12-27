import { render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type * as LocalData from "@/shared/local-data"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

import type { HreGuildRaidScoring } from "@/entities/hre-mission"

import { GuildRaidPointsCard } from "./guild-raid-points-card"

const mocks = vi.hoisted(() => ({
  values: [] as unknown[],
  details: null as unknown,
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string, values?: { level?: string }) =>
      values?.level ? `${key}|${values.level}` : key,
  }),
}))
vi.mock("@/shared/local-data", async (importOriginal) => ({
  ...(await importOriginal<typeof LocalData>()),
  useCatalogDataset: (_: string, map: (records: unknown[]) => unknown) => ({
    status: "ready",
    data: map(mocks.values),
  }),
  usePlayerChunk: (_: string, map: (chunk: unknown) => unknown) => ({
    status: "ready",
    data: map(mocks.details),
  }),
}))

const scoring: HreGuildRaidScoring = [
  { rarity: "Epic", points: [3, 10, 18] },
  { rarity: "Mythic", points: [5, 15, 25] },
]
const renderCard = (served: HreGuildRaidScoring | null = scoring) =>
  render(
    <TooltipProvider>
      <GuildRaidPointsCard scoring={served} />
    </TooltipProvider>
  )

describe("GuildRaidPointsCard", () => {
  beforeEach(() => {
    mocks.values = [
      {
        guildRaidDamageTiersByPowerLevel: [
          [0, 1, 75],
          [0, 1, 52_000],
        ],
      },
    ]
    mocks.details = { powerLevel: 2 }
  })

  it("shows the points per damage limit at the player's Power Level and boss rarity", () => {
    renderCard()
    expect(
      screen.getByText("payoff.guildRaid.description|2")
    ).toBeInTheDocument()
    const row = screen.getByTestId("hre-guild-raid-points-52000")
    expect(within(row).getByRole("rowheader")).toHaveTextContent("52,000")
    expect(
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual(["18", "25"])
  })

  it("stays away without the Power Level, the damage limits or the points", () => {
    const shown = () => screen.queryByTestId("hre-guild-raid-points")
    mocks.details = null
    const noLevel = renderCard()
    expect(shown()).toBeNull()
    noLevel.unmount()
    mocks.details = { powerLevel: 2 }
    const noScoring = renderCard(null)
    expect(shown()).toBeNull()
    noScoring.unmount()
    mocks.values = [{}]
    renderCard()
    expect(shown()).toBeNull()
  })
})
