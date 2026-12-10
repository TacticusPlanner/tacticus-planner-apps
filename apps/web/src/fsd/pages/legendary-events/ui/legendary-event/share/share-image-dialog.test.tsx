import type { i18n as I18n } from "i18next"
import userEvent from "@testing-library/user-event"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import type {
  LegendaryEventPlan,
  LegendaryEventProgress,
  LegendaryEventRosterUnit,
} from "@/entities/legendary-event"
import {
  lysanderAlphaProgressRecord,
  lysanderEvent,
} from "@/test/fixtures/legendary-events"
import { required } from "@/shared/lib"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, waitFor, within } from "@/test/render"

import { buildProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import { ShareImageDialog } from "./share-image-dialog"

const domToBlob = vi.fn()
vi.mock("modern-screenshot", () => ({
  domToBlob: (...args: unknown[]) => domToBlob(...args),
}))
const downloadBlob = vi.fn()
vi.mock("@/shared/lib/browser/download-file", () => ({
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}))

let i18n: I18n
const png = new Blob(["png"], { type: "image/png" })

// Battle 2 fully cleared, so it sits between open battles.
const progress = {
  id: lysanderEvent.id,
  alpha: {
    encounters: lysanderAlphaProgressRecord.encounters.map(
      (encounter, index) =>
        index === 1
          ? { ...encounter, objectivesCleared: [0, 1, 2, 3, 4, 5] }
          : encounter
    ),
  },
  beta: { encounters: [] },
  gamma: null,
} as unknown as LegendaryEventProgress

const [first, second, third, reserve] = lysanderEvent.alpha.availableUnitIds
const roster = [
  {
    unitId: first,
    rank: "Gold1",
    progressionIndex: "Legendary:RedFiveStars",
    abilities: [
      { abilityId: "active", level: 40 },
      { abilityId: "passive", level: 35 },
    ],
  },
] as unknown as LegendaryEventRosterUnit[]

const plan = {
  teams: [
    {
      id: "t1",
      laneId: "alpha",
      name: "Flyers",
      sortOrder: 0,
      memberUnitIds: [first, second, third],
      reserveUnitId: reserve,
      objectiveIndexes: [0],
      runDepths: [{ run: 1, expectedBattleClears: 6, recordedAt: "" }],
    },
  ],
} as unknown as LegendaryEventPlan

function renderButton() {
  return render(
    <ShareImageDialog
      event={lysanderEvent}
      name="Lysander"
      progressGrid={buildProgressGridViewModel(lysanderEvent, progress)}
      teams={{
        state: { kind: "ready", plan, units: [], roster },
        run: 1,
        estimates: { kind: "hidden" },
      }}
      onClose={() => undefined}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

async function openDialog() {
  renderButton()
  return screen.getByRole("dialog", { name: "Share progress and teams" })
}

describe("ShareImageDialog", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  beforeEach(() => {
    domToBlob.mockReset().mockResolvedValue(png)
    downloadBlob.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, "share")
    Reflect.deleteProperty(navigator, "canShare")
    Reflect.deleteProperty(navigator, "clipboard")
  })

  it("previews the event's battles in battle order and its teams", async () => {
    const dialog = await openDialog()
    const card = within(dialog).getByTestId("share-image-card")

    expect(
      within(card).getByRole("heading", { name: "Lysander" })
    ).toBeVisible()
    const lanes = within(card).getAllByTestId("share-image-lane")
    const alpha = required(lanes[0], "alpha")
    const gamma = required(lanes[2], "gamma")
    expect(lanes.map((lane) => lane.dataset.lane)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ])
    const battles = within(alpha).getAllByTestId("share-image-battle")
    expect(battles.map((row) => row.dataset.battle)).toEqual(
      lysanderEvent.alpha.battleIds.map((_, index) => String(index + 1))
    )
    expect(battles[1]).toHaveAttribute("data-complete", "true")
    expect(
      within(required(battles[1], "battle 2")).getByText("Fully cleared")
    ).toBeInTheDocument()
    expect(
      within(gamma).getByText("No synced progress in this lane.")
    ).toBeVisible()

    const team = within(alpha).getByTestId("share-image-team")
    expect(within(team).getByText("Flyers")).toBeVisible()
    expect(within(team).getByText("Battles 1–6")).toBeVisible()
    const tiles = within(team).getAllByTestId("event-unit-tile")
    expect(tiles).toHaveLength(4)
    expect(tiles[0]).toHaveAttribute("data-owned", "true")
    expect(
      within(required(tiles[0], "first tile")).getByTestId(
        "event-unit-tile-abilities"
      )
    ).toHaveTextContent("A40 P35")
    expect(tiles[1]).toHaveAttribute("data-owned", "false")
    expect(within(team).getByText("Reserve")).toBeVisible()
  })

  it("leaves the teams out when switched off", async () => {
    const dialog = await openDialog()

    await userEvent.click(within(dialog).getByRole("switch", { name: "Teams" }))

    expect(within(dialog).queryByTestId("share-image-team")).toBeNull()
    expect(
      within(dialog).getAllByTestId("share-image-battle").length
    ).toBeGreaterThan(0)
  })

  it("downloads the preview as a PNG", async () => {
    const dialog = await openDialog()

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Download" })
    )

    await waitFor(() =>
      expect(downloadBlob).toHaveBeenCalledWith(
        png,
        "astarLysander-legendary-event.png"
      )
    )
    const [element] = domToBlob.mock.calls.at(-1) as [HTMLElement]
    expect(element).toBe(within(dialog).getByTestId("share-image-card"))
    expect(within(dialog).queryByRole("button", { name: "Share" })).toBeNull()
  })

  it("captures the image only on a press, once until the preview changes", async () => {
    const dialog = await openDialog()
    // Opening and switching never capture: a capture holds the page on a phone.
    await userEvent.click(within(dialog).getByRole("switch", { name: "Teams" }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(domToBlob).not.toHaveBeenCalled()

    const download = within(dialog).getByRole("button", { name: "Download" })
    await userEvent.click(download)
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce())
    await waitFor(() => expect(download).toBeEnabled())
    await userEvent.click(download)
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledTimes(2))
    expect(domToBlob).toHaveBeenCalledOnce()
    // Only custom properties are left out of the copied styles.
    const [, options] = domToBlob.mock.calls[0] as [
      HTMLElement,
      { includeStyleProperties: string[] },
    ]
    expect(
      options.includeStyleProperties.some((name) => name.startsWith("--"))
    ).toBe(false)
  })

  it("opens the share sheet with the image where the browser shares files", async () => {
    const share = vi.fn(async () => {})
    Object.assign(navigator, { share, canShare: () => true })
    const dialog = await openDialog()

    await userEvent.click(within(dialog).getByRole("button", { name: "Share" }))

    await waitFor(() => expect(share).toHaveBeenCalledOnce())
    const [data] = share.mock.calls[0] as unknown as [ShareData]
    expect(data.files?.[0]?.name).toBe("astarLysander-legendary-event.png")
    expect(downloadBlob).not.toHaveBeenCalled()
  })

  it("copies the image where the clipboard takes images", async () => {
    class FakeClipboardItem {
      readonly items: Record<string, Blob | Promise<Blob>>
      constructor(items: Record<string, Blob | Promise<Blob>>) {
        this.items = items
      }
    }
    vi.stubGlobal("ClipboardItem", FakeClipboardItem)
    const write = vi.fn(async () => {})
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write },
    })
    const dialog = await openDialog()

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Copy image" })
    )

    await waitFor(() => expect(write).toHaveBeenCalledOnce())
    const [items] = write.mock.calls[0] as unknown as [FakeClipboardItem[]]
    await expect(items[0]?.items["image/png"]).resolves.toBe(png)
  })
})
