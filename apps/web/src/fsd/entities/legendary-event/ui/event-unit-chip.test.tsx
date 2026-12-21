import { describe, expect, it, vi } from "vitest"

import {
  fireEvent,
  render as renderWithProviders,
  screen,
  waitFor,
  within,
} from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import type { EventUnitChipData as UnitChipData } from "../lib/event-unit-chip-data"
import {
  DEFAULT_UNIT_TILE_VIEW,
  UnitTileSettingsContext,
} from "../model/unit-tile-view"
import type { UnitTileSettings, UnitTileView } from "../model/unit-tile-view"
import { EventUnitChip } from "./event-unit-chip"

/** Rendered under a router: the details panel links to the unit's Library page. */
function render(ui: Parameters<typeof renderWithProviders>[0]) {
  return renderWithProviders(ui, { route: "/" })
}

const RELIC = { id: "R_Ring_Relic", rarity: "Legendary" as const }

/** The chip as the Legendary Events pages render it: under the account's unit tile view, with a
 *  relic lookup that knows one relic. */
function UnitChip({
  view = {},
  ...props
}: Parameters<typeof EventUnitChip>[0] & { view?: Partial<UnitTileView> }) {
  const settings: UnitTileSettings = {
    view: { ...DEFAULT_UNIT_TILE_VIEW, ...view },
    relicOf: (ids) => (ids.includes(RELIC.id) ? RELIC : undefined),
  }
  return (
    <UnitTileSettingsContext.Provider value={settings}>
      <EventUnitChip {...props} />
    </UnitTileSettingsContext.Provider>
  )
}
const helbrecht: UnitChipData = {
  unitId: "templHelbrecht",
  owned: true,
  rank: "Diamond1",
  progression: "Legendary:RedFourStars",
  activeLevel: 8,
  passiveLevel: 8,
}
const thoread: UnitChipData = { unitId: "templAncient", owned: false }

const HELBRECHT_LABEL =
  "High Marshal Helbrecht, Legendary, Diamond I, Active ability level 8, passive ability level 8"

async function chipOf(name: string | RegExp) {
  return screen.findByRole("img", { name })
}

describe("EventUnitChip", () => {
  it("shows an owned unit's name, rarity letter, rank and abilities", async () => {
    render(<UnitChip unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(within(chip).getByTestId("event-board-unit-name")).toHaveTextContent(
      "Helbrecht"
    )
    const badge = within(chip).getByTestId("unit-chip-rarity")
    expect(badge).toHaveAttribute("data-rarity", "Legendary")
    expect(badge.querySelector("img")?.getAttribute("src")).toContain(
      "rarity/legendary"
    )
    expect(chip).toHaveTextContent("A8")
    expect(chip).toHaveTextContent("P8")
    expect(chip).toHaveAttribute("data-rank", "Diamond1")
  })

  it("cuts a long name on one line instead of wrapping it", async () => {
    render(<UnitChip fill unit={{ ...helbrecht, unitId: "tyranParasite" }} />)
    const chip = await chipOf(/^Parasite of Mortrex/)
    const name = within(chip).getByTestId("event-board-unit-name")
    expect(name).toHaveTextContent("Parasite of Mortrex")
    expect(name).toHaveClass("truncate")
  })

  it("mutes a locked unit: no badge, rank, abilities or shading", async () => {
    render(<UnitChip unit={thoread} />)
    const chip = await chipOf("Ancient Thoread, not unlocked")
    expect(within(chip).getByTestId("event-board-unit-name")).toHaveTextContent(
      "Thoread"
    )
    expect(chip).toHaveTextContent("Locked")
    expect(
      within(chip).queryByTestId("unit-chip-rarity")
    ).not.toBeInTheDocument()
    expect(chip).not.toHaveTextContent(/A\d/)
    expect(chip).not.toHaveAttribute("data-shaded")
    expect(chip.getAttribute("style")).toBeNull()
  })

  it("shows only the name and portrait without a roster", async () => {
    render(<UnitChip unit={{ unitId: "templHelbrecht", owned: undefined }} />)
    const chip = await chipOf("High Marshal Helbrecht")
    expect(within(chip).getByTestId("event-board-unit-name")).toHaveTextContent(
      "Helbrecht"
    )
    expect(
      within(chip).queryByTestId("unit-chip-rarity")
    ).not.toBeInTheDocument()
    expect(chip).not.toHaveTextContent("Locked")
    expect(chip).not.toHaveTextContent(/A\d/)
  })

  it("tints an owned unit in its rank colour only while Rank shading is shown", async () => {
    const { unmount } = render(<UnitChip unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(chip).toHaveAttribute("data-shaded", "true")
    expect(chip.style.backgroundColor).toContain("--rank-diamond1")
    unmount()

    render(<UnitChip unit={helbrecht} view={{ rankShading: false }} />)
    const plain = await chipOf(HELBRECHT_LABEL)
    expect(plain).not.toHaveAttribute("data-shaded")
    expect(plain.style.backgroundColor).toBe("")
  })

  it("leaves out the parts the tile view hides, keeping the full accessible name", async () => {
    render(
      <UnitChip
        unit={helbrecht}
        view={{ name: false, rarity: false, rank: false, activeAbility: false }}
      />
    )
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(
      within(chip).queryByTestId("event-board-unit-name")
    ).not.toBeInTheDocument()
    expect(
      within(chip).queryByTestId("unit-chip-rarity")
    ).not.toBeInTheDocument()
    expect(chip.querySelector('img[src*="rank"]')).toBeNull()
    expect(chip).not.toHaveTextContent("A8")
    expect(chip).toHaveTextContent("P8")
    expect(chip).toHaveAttribute("data-layout", "stack")
  })

  it("puts the rarity badge in the portrait's place when the portrait is hidden", async () => {
    render(<UnitChip unit={helbrecht} view={{ portrait: false }} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(chip.querySelector(".rounded-full.bg-portrait")).toBeNull()
    expect(within(chip).getByTestId("unit-chip-rarity")).not.toHaveClass(
      "absolute"
    )
  })

  it("keeps the portrait when the name is hidden too, or the place names the unit", async () => {
    render(
      <UnitChip
        showName={false}
        unit={helbrecht}
        view={{ portrait: false, name: false }}
      />
    )
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(chip.querySelector(".rounded-full.bg-portrait")).not.toBeNull()
  })

  it("shows the equipped relic unless the view hides it", async () => {
    const equipped = { ...helbrecht, equipmentIds: ["I_Crit_L001", RELIC.id] }
    const { unmount } = render(<UnitChip unit={equipped} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(within(chip).getByTestId("event-board-unit-relic")).toHaveAttribute(
      "data-relic",
      RELIC.id
    )
    unmount()

    render(<UnitChip unit={equipped} view={{ relic: false }} />)
    expect(
      within(await chipOf(HELBRECHT_LABEL)).queryByTestId(
        "event-board-unit-relic"
      )
    ).not.toBeInTheDocument()
  })

  it("leaves out the Healer and Mechanic icons when the view hides them", async () => {
    render(
      <UnitChip
        unit={{ ...helbrecht, supportTraits: ["Healer"] }}
        view={{ supportTraits: false }}
      />
    )
    expect(
      within(await chipOf(/^High Marshal Helbrecht/)).queryByTestId(
        "event-board-unit-trait"
      )
    ).not.toBeInTheDocument()
  })

  it("never shows stars on the chip", async () => {
    render(<UnitChip unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(
      within(chip).queryByTestId("event-board-unit-stars")
    ).not.toBeInTheDocument()
  })
})

describe("EventUnitChip details", () => {
  const visibleDetails = () =>
    document.querySelector<HTMLElement>(
      '[data-slot="tooltip-content"] [data-testid="unit-chip-details"], [data-slot="popover-content"] [data-testid="unit-chip-details"]'
    )

  it("shows the long name, rarity with stars, rank and abilities on hover", async () => {
    render(<UnitChip unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    fireEvent.pointerMove(chip, { pointerType: "mouse" })
    await waitFor(() => expect(visibleDetails()).not.toBeNull())
    const details = visibleDetails()!
    expect(details).toHaveTextContent("High Marshal Helbrecht")
    expect(details).toHaveTextContent("Legendary")
    // Four red stars as art, and the short "Legendary 4★" for screen readers.
    expect(details.querySelectorAll('img[src*="star"]')).toHaveLength(4)
    expect(details).toHaveTextContent("Legendary 4★")
    expect(details).toHaveTextContent("Diamond I")
    expect(details).toHaveTextContent("Active 8 · Passive 8")
  })

  it("keeps the hover tooltip free of the Library link", async () => {
    render(<UnitChip unit={helbrecht} />)
    fireEvent.pointerMove(await chipOf(HELBRECHT_LABEL), {
      pointerType: "mouse",
    })
    await waitFor(() => expect(visibleDetails()).not.toBeNull())
    expect(visibleDetails()?.querySelector("a")).toBeNull()
  })

  it("shows the details on keyboard focus of a table chip, and Enter still runs its action", async () => {
    const onActivate = vi.fn()
    render(
      <UnitChip
        action={{ onActivate, hint: "Start a team with this unit" }}
        unit={helbrecht}
      />
    )
    const button = await screen.findByRole("button", { name: HELBRECHT_LABEL })
    expect(button).toHaveAccessibleDescription("Start a team with this unit")
    fireEvent.focus(button)
    await waitFor(() => expect(visibleDetails()).not.toBeNull())
    fireEvent.click(button)
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it("shows a board chip as a tile: smaller portrait, bigger rank icon, the name after them", async () => {
    render(<UnitChip fill unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(chip).toHaveAttribute("data-layout", "tile")
    expect(chip.querySelector(".size-portrait-xs")).not.toBeNull()
    expect(chip.querySelector(".size-icon-md")).not.toBeNull()
  })

  it("puts a team card's rank icon and rarity badge on the portrait at 24px", async () => {
    render(<UnitChip card unit={helbrecht} />)
    const chip = await chipOf(HELBRECHT_LABEL)
    expect(chip).toHaveAttribute("data-layout", "card")
    const rank = chip.querySelector<HTMLElement>('img[src*="Rank_"]')
    const badge = screen.getByTestId("unit-chip-rarity")
    // In a row under the portrait on a narrow cell, on its corners from 6rem.
    expect(rank).toHaveClass("size-icon-md", "@[6rem]:absolute")
    expect(rank).not.toHaveClass("absolute")
    expect(badge).toHaveClass("size-icon-md")
    expect(rank?.parentElement).toBe(badge.parentElement)
    // 40px on a phone's narrow cell, 64px once the cell is 6rem wide.
    expect(chip.querySelector(".size-portrait-sm")).toHaveClass(
      "@[6rem]:size-portrait-md"
    )
  })

  it("lets a focusable chip (a team card's) open its details from the keyboard", async () => {
    render(<UnitChip focusable unit={helbrecht} />)
    const button = await screen.findByRole("button", { name: HELBRECHT_LABEL })
    expect(button).toHaveAttribute("aria-expanded", "false")
    fireEvent.click(button)
    expect(button).toHaveAttribute("aria-expanded", "true")
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "High Marshal Helbrecht"
    )
  })

  it("links the details panel to the unit's Library page", async () => {
    render(<UnitChip focusable unit={helbrecht} />)
    fireEvent.click(
      await screen.findByRole("button", { name: HELBRECHT_LABEL })
    )
    const link = within(await screen.findByRole("dialog")).getByRole("link", {
      name: "Open in Library",
    })
    expect(link).toHaveAttribute("href", "/library/characters/templHelbrecht")
  })

  it("links a locked unit's details panel to its Library page too", async () => {
    render(<UnitChip focusable unit={thoread} />)
    fireEvent.click(await screen.findByRole("button", { name: /Thoread/ }))
    expect(
      within(await screen.findByRole("dialog")).getByRole("link", {
        name: "Open in Library",
      })
    ).toHaveAttribute("href", "/library/characters/templAncient")
  })

  it("returns focus to a focusable chip when its details close with Escape", async () => {
    render(<UnitChip focusable unit={helbrecht} />)
    const button = await screen.findByRole("button", { name: HELBRECHT_LABEL })
    button.focus()
    fireEvent.click(button)
    const dialog = await screen.findByRole("dialog")
    fireEvent.keyDown(dialog, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(button).toHaveFocus()
  })

  it("keeps a plain chip out of the Tab order", async () => {
    render(<UnitChip unit={helbrecht} />)
    await chipOf(HELBRECHT_LABEL)
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("opens the details on a touch long-press without running the action", async () => {
    const onActivate = vi.fn()
    render(
      <UnitChip
        action={{ onActivate, hint: "Start a team with this unit" }}
        unit={helbrecht}
      />
    )
    const button = await screen.findByRole("button", { name: HELBRECHT_LABEL })
    vi.useFakeTimers()
    try {
      fireEvent.pointerDown(button, { pointerType: "touch" })
      vi.advanceTimersByTime(450)
      fireEvent.pointerUp(button, { pointerType: "touch" })
      fireEvent.click(button)
    } finally {
      vi.useRealTimers()
    }
    await waitFor(() =>
      expect(
        document.querySelector(
          '[data-slot="popover-content"] [data-testid="unit-chip-details"]'
        )
      ).not.toBeNull()
    )
    expect(onActivate).not.toHaveBeenCalled()
  })

  it("keeps a touch tap's action and opens no details", async () => {
    const onActivate = vi.fn()
    render(
      <UnitChip
        action={{ onActivate, hint: "Start a team with this unit" }}
        unit={helbrecht}
      />
    )
    const button = await screen.findByRole("button", { name: HELBRECHT_LABEL })
    fireEvent.pointerDown(button, { pointerType: "touch" })
    fireEvent.pointerUp(button, { pointerType: "touch" })
    fireEvent.click(button)
    expect(onActivate).toHaveBeenCalledTimes(1)
    expect(visibleDetails()).toBeNull()
  })

  it("opens a long-pressed chip inside a team row without opening the row", async () => {
    const onRowClick = vi.fn()
    render(
      <button onClick={onRowClick} type="button">
        <UnitChip unit={helbrecht} />
      </button>
    )
    const chip = await chipOf(HELBRECHT_LABEL)
    vi.useFakeTimers()
    try {
      fireEvent.pointerDown(chip, { pointerType: "touch" })
      vi.advanceTimersByTime(450)
      fireEvent.pointerUp(chip, { pointerType: "touch" })
      fireEvent.click(chip)
    } finally {
      vi.useRealTimers()
    }
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it("lists the unit's damage types by where they come from", async () => {
    await seedGameCatalog({
      characters: [
        {
          id: "templHelbrecht",
          name: "Helbrecht",
          meleeDamage: "Power",
          meleeHits: 3,
          rangedDamage: "Bolter",
          rangedHits: 2,
          activeAbilityDamage: ["Bolter"],
          passiveAbilityDamage: [],
        },
      ],
    })
    render(<UnitChip focusable unit={helbrecht} />)
    fireEvent.click(
      await screen.findByRole("button", { name: HELBRECHT_LABEL })
    )
    const damage = await within(await screen.findByRole("dialog")).findByTestId(
      "unit-chip-damage"
    )
    const row = (origin: string) =>
      damage.querySelector(`[data-origin="${origin}"]`)
    expect(row("melee")).toHaveTextContent("Melee Power 3 hits")
    expect(row("ranged")).toHaveTextContent("Ranged Bolter 2 hits")
    expect(row("active")).toHaveTextContent("Active ability Bolter")
    expect(row("passive")).toBeNull()
  })

  it("shows a locked unit's name and Not owned", async () => {
    render(<UnitChip unit={thoread} />)
    const chip = await chipOf("Ancient Thoread, not unlocked")
    fireEvent.pointerMove(chip, { pointerType: "mouse" })
    await waitFor(() => expect(visibleDetails()).not.toBeNull())
    const details = visibleDetails()!
    expect(details).toHaveTextContent("Ancient Thoread")
    expect(details).toHaveTextContent("Not owned")
    expect(details).not.toHaveTextContent("Active")
  })
})
