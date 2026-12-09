import { Suspense } from "react"
import type { ReactNode } from "react"
import i18next from "i18next"
import type { BackendModule, i18n as I18n, ReadCallback } from "i18next"
import { I18nextProvider, initReactI18next } from "react-i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { useCatalogDataset } from "@/shared/local-data"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, render, screen, waitFor, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"
import { lysanderBattleNpcs } from "@/test/fixtures/lysander-battles"
import dailiesEn from "../../../../../public/locales/en/dailies.json"

import { useCampaignBattleDialog } from "../model/campaign-battle-dialog-store"
import type { CampaignBattleDialogStore } from "../model/campaign-battle-dialog-store"
import {
  CampaignBattleDialog,
  CampaignBattleDialogHost,
} from "./campaign-battle-dialog"

// Archimatos's served ladder opens at rank 5 / 5 stars, then rank 8 (Bronze III) / 5 stars.
const battle = {
  id: "indomitusElite40",
  campaignGroupId: "elite1",
  type: "Elite",
  challenge: false,
  nodeNumber: 40,
  battleIndex: 39,
  slots: 5,
  dailyAttempts: 6,
  energyCost: 10,
  enemyPower: 12_345,
  enemiesTotal: 4,
  boardId: "C1_40",
  spawnPointsSet: 0,
  detailedEnemyTypes: [
    {
      id: "blackBossPossession",
      name: "Archimatos",
      count: 3,
      rank: "Bronze3",
      stars: 5,
    },
    { id: "unknownNpc", name: "Unknown", count: 1, rank: "Stone1", stars: 0 },
  ],
}

let i18n: I18n

const testRewardFormat = { reward: (id: string) => ({ label: `Reward ${id}` }) }
function TestRewardFormat({
  children,
}: {
  children: (format: typeof testRewardFormat) => ReactNode
}) {
  return <>{children(testRewardFormat)}</>
}

/** A page that lists raids and hosts the dialog, reporting each of its renders. */
function RaidsPage({
  onRender,
}: {
  onRender: (dialog: CampaignBattleDialogStore) => void
}) {
  const dialog = useCampaignBattleDialog()
  onRender(dialog)
  return <CampaignBattleDialogHost dialog={dialog} />
}

/** A page hosting the dialog beside its own content, as Today's plan does. */
function PlanPage({
  onDialog,
}: {
  onDialog: (dialog: CampaignBattleDialogStore) => void
}) {
  const dialog = useCampaignBattleDialog()
  onDialog(dialog)
  // The battle read the dialog shares: once ready, the enemy tiles render and read their copy.
  const battles = useCatalogDataset("campaign-battles")
  return (
    <>
      <p>Today's plan</p>
      {battles.status === "ready" ? <p>Battles read</p> : null}
      <CampaignBattleDialogHost dialog={dialog} />
    </>
  )
}

describe("CampaignBattleDialog", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en", { en: { dailies: dailiesEn } })
  })
  beforeEach(async () => {
    vi.unstubAllGlobals()
    setViewportWidth(1280)
    await seedGameCatalog({
      "campaign-battles": [battle],
      npcs: lysanderBattleNpcs,
    })
  })

  it("shows the location's energy, slots, power and enemies with their level", async () => {
    render(
      <CampaignBattleDialog
        onClose={() => {}}
        target={{
          battleId: battle.id,
          title: {
            campaignName: "Indomitus",
            difficultyLabel: "Elite",
            nodeLabel: "Elite 40",
          },
        }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )

    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Indomitus Elite 40"
    )
    const summary = await within(dialog).findByTestId("campaign-battle-summary")
    expect(summary).toHaveTextContent("10 energy")
    expect(summary).toHaveTextContent("5 unit slots")
    expect(summary).toHaveTextContent("Enemy power 12,345")
    expect(
      within(dialog).getByTestId("campaign-battle-enemies")
    ).toHaveTextContent("Enemies 4 enemies")
    // The board sits beside the enemies on desktop.
    expect(
      await within(dialog).findByTestId("battle-map-image")
    ).toHaveAttribute("data-map", "C1_40")
    expect(
      within(dialog).getByRole("img", { name: "Battle board" })
    ).toBeInTheDocument()

    const tiles = await within(dialog).findAllByTestId("battle-enemy-tile")
    expect(
      tiles.map((tile) => [
        tile.getAttribute("data-npc"),
        tile.getAttribute("data-level"),
      ])
    ).toEqual([
      ["blackBossPossession", "resolved"],
      ["unknownNpc", "unknownLevel"],
    ])
  })

  it("opens full screen on a phone with the map shown and Previous / Next at the bottom", async () => {
    setViewportWidth(390)
    render(
      <CampaignBattleDialog
        navigation={{
          previousLabel: "Previous battle",
          nextLabel: "Next battle",
          onNext: () => {},
          position: "2 of 3",
        }}
        onClose={() => {}}
        target={{
          battleId: battle.id,
          title: { campaignName: "Indomitus", nodeLabel: "Elite 40" },
        }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveAttribute("data-slot", "sheet-content")
    expect(within(dialog).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Indomitus Elite 40"
    )
    expect(
      await within(dialog).findByTestId("campaign-battle-summary")
    ).toHaveTextContent("10 energy")
    expect(
      await within(dialog).findAllByTestId("battle-enemy-tile")
    ).toHaveLength(2)
    // The board shows without a Map disclosure.
    expect(
      await within(dialog).findByTestId("battle-map-image")
    ).toHaveAttribute("data-map", "C1_40")
    expect(
      within(dialog).queryByRole("button", { name: "Map" })
    ).not.toBeInTheDocument()
    // Previous / Next sit in the footer, after the body.
    const stepper = within(dialog).getByTestId("campaign-battle-stepper")
    expect(
      stepper.closest("[data-slot=responsive-dialog-footer]")
    ).not.toBeNull()
    expect(stepper).toHaveTextContent("2 of 3")
  })

  it("explains energy, unit slots and enemy power in hints you can open", async () => {
    render(
      <CampaignBattleDialog
        onClose={() => {}}
        target={{
          battleId: battle.id,
          title: { campaignName: "Indomitus", nodeLabel: "Elite 40" },
        }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )

    const summary = await screen.findByTestId("campaign-battle-summary")
    expect(
      within(summary)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual(["10 energy", "5 unit slots", "Enemy power 12,345"])
  })

  it("lists the battle's rewards with drop rate and pieces per energy", async () => {
    await seedGameCatalog({
      "campaign-battles": [
        {
          ...battle,
          rewards: {
            guaranteed: [
              { id: "gold", min: 93, max: 160 },
              { id: "upgDmgU010", min: 1, max: 1 },
            ],
            potential: [
              {
                id: "upgDmgU010",
                chanceId: "upgradeUncommon_elite",
                rewardKind: "upgradeUncommon",
                numerator: 2,
                denominator: 8,
                effectiveRate: 0.333,
              },
            ],
            medals: [
              { medals: 1, id: "gold", min: 50, max: 50 },
              { medals: 3, id: "upgDmgC006", min: 1, max: 1 },
            ],
            milestones: [],
          },
        },
      ],
      npcs: lysanderBattleNpcs,
    })
    render(
      <CampaignBattleDialog
        onClose={() => {}}
        RewardFormat={TestRewardFormat}
        target={{
          battleId: battle.id,
          title: { campaignName: "Indomitus", nodeLabel: "Elite 40" },
        }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )

    const perWin = await screen.findByTestId("campaign-battle-win-rewards")
    const rows = within(perWin).getAllByRole("row").slice(1)
    // The item first: 1 guaranteed and a 33.3% chance of one more is 1.333 a win, 0.13 per energy.
    expect(rows[0]).toHaveTextContent("Reward upgDmgU010×1")
    expect(rows[0]).toHaveTextContent("Guaranteed, 33.3% for +1")
    expect(rows[0]).toHaveTextContent("0.13")
    expect(rows[0]).toHaveTextContent("8 energy each")
    // Gold last, as a range: 126.5 a win, 13 per energy.
    expect(rows[1]).toHaveTextContent("Reward gold93–160")
    expect(rows[1]).toHaveTextContent("Guaranteed")
    expect(rows[1]).toHaveTextContent("13")
    expect(
      within(perWin).getByRole("button", { name: "Per energy" })
    ).toBeInTheDocument()

    const oneTime = screen.getByTestId("campaign-battle-one-time-rewards")
    expect(
      within(oneTime)
        .getAllByTestId("campaign-battle-one-time-condition")
        .map((condition) => condition.getAttribute("aria-label"))
    ).toEqual(["First win with 1 medal", "First win with 3 medals"])
  })

  it("says so when the battle is not in the game data", async () => {
    render(
      <CampaignBattleDialog
        onClose={() => {}}
        target={{ battleId: "missing", title: { campaignName: "missing" } }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )

    expect(
      await screen.findByText("This battle isn't in the game data.")
    ).toBeInTheDocument()
  })

  it("renders nothing while no location is picked", () => {
    render(<CampaignBattleDialog onClose={() => {}} target={null} />, {
      route: "/",
      wrapper: i18nWrapper(i18n),
    })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("opens and closes from its host without re-rendering the page that lists the raids", async () => {
    let pageRenders = 0
    let dialog: CampaignBattleDialogStore | undefined
    render(
      <RaidsPage
        onRender={(store) => {
          pageRenders += 1
          dialog = store
        }}
      />,
      { route: "/", wrapper: i18nWrapper(i18n) }
    )
    const settled = pageRenders

    act(() =>
      dialog!.show({
        battleId: battle.id,
        title: { campaignName: "Indomitus", nodeLabel: "Elite 40" },
      })
    )
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    act(() => dialog!.close())
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(pageRenders).toBe(settled)
  })

  it("keeps the page mounted while the dialog's copy is still loading", async () => {
    // A real suspending i18n, as in the app: `dailies` is preloaded, the enemy tiles' copy is not.
    const pending: ReadCallback[] = []
    const backend: BackendModule = {
      type: "backend",
      init: () => {},
      read: (_language, namespace, callback) => {
        if (namespace === "dailies") callback(null, dailiesEn)
        else pending.push(callback)
      },
    }
    const suspending = i18next.createInstance()
    await suspending
      .use(backend)
      .use(initReactI18next)
      .init({
        lng: "en",
        fallbackLng: false,
        ns: ["dailies"],
        defaultNS: "dailies",
        interpolation: { escapeValue: false },
        react: { useSuspense: true },
      })
    const page: { dialog?: CampaignBattleDialogStore } = {}
    render(
      <I18nextProvider i18n={suspending}>
        <Suspense fallback={<p>Route loading</p>}>
          <PlanPage onDialog={(dialog) => (page.dialog = dialog)} />
        </Suspense>
      </I18nextProvider>,
      { route: "/" }
    )

    act(() =>
      page.dialog?.show({
        battleId: battle.id,
        title: { campaignName: "Indomitus", nodeLabel: "Elite 40" },
      })
    )

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    await screen.findByText("Battles read")
    // The dialog's own boundary shows its loading skeleton (the suspended body stays, hidden).
    const loading = screen.getAllByTestId("campaign-battle-loading")
    expect(loading.at(-1)).toBeVisible()
    expect(screen.getByText("Today's plan")).toBeVisible()
    expect(screen.queryByText("Route loading")).toBeNull()

    // Each namespace the tiles read arrives; later reads may ask for more.
    await waitFor(() => {
      act(() => {
        for (const callback of pending.splice(0)) callback(null, {})
      })
      expect(screen.getByTestId("campaign-battle-summary")).toHaveTextContent(
        "10 energy"
      )
    })
    expect(screen.getByText("Today's plan")).toBeInTheDocument()
  })
})
