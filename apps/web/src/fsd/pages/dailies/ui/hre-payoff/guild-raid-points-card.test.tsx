import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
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
    t: (key: string, values?: Record<string, string>) =>
      [key, ...Object.values(values ?? {})].join("|"),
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
  { rarity: "Legendary", points: [4, 12, 21] },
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

  const rows = () =>
    within(screen.getByTestId("hre-guild-raid-points"))
      .getAllByTestId(/^hre-guild-raid-points-/)
      .map((row) => [
        within(row).getByRole("rowheader").textContent,
        within(row).getByRole("cell").textContent,
      ])

  it("shows the points per damage range at the player's Power Level for the picked boss rarity", async () => {
    const user = userEvent.setup()
    renderCard()
    expect(
      screen.getByText("payoff.guildRaid.description|2")
    ).toBeInTheDocument()
    expect(rows()).toEqual([
      ["payoff.guildRaid.noDamage", "4"],
      ["payoff.guildRaid.range|1|51,999", "12"],
      ["payoff.guildRaid.orMore|52,000", "21"],
    ])
    await user.click(
      screen.getByRole("combobox", { name: "payoff.guildRaid.rarity" })
    )
    await user.click(
      await screen.findByRole("option", { name: /rarities\.Mythic/ })
    )
    expect(rows().map(([, points]) => points)).toEqual(["5", "15", "25"])
  })

  it("starts on the highest served rarity without Legendary", () => {
    renderCard([{ rarity: "Epic", points: [3, 10, 18] }])
    expect(rows().map(([, points]) => points)).toEqual(["3", "10", "18"])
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
