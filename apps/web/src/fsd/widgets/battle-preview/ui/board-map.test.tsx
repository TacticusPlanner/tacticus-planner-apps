import { useState } from "react"
import type { i18n as I18n } from "i18next"
import type { BattleBoardStorageModel } from "@workspace/game-catalog"
import { beforeAll, describe, expect, it } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"

import { BattleBoardPicture, BoardMap } from "./board-map"

let i18n: I18n

// A 2x2 grid on a 13x14 visual board: spawn set 1 puts the player on (0,0) and two enemies on row 1.
const board = (id: string): BattleBoardStorageModel => ({
  id,
  columns: 2,
  rows: 2,
  visualColumns: 13,
  visualRows: 14,
  visualFirstColumn: 3,
  visualFirstRow: 2,
  tiles: [0, 1].flatMap((row) =>
    [0, 1].map((column) => ({
      column,
      row,
      terrain: "Grass",
      elevation: 2,
      blocked: false,
    }))
  ),
  spawnPointSets: [
    [{ team: 0, column: 1, row: 0 }],
    [
      { team: 0, column: 0, row: 0 },
      { team: 1, column: 0, row: 1 },
      { team: 2, column: 1, row: 1 },
    ],
  ],
})

const renderPicture = (boardId: string, spawnPointsSet = 0) =>
  render(
    <BattleBoardPicture
      alt="Board of battle 1"
      boardId={boardId}
      spawnPointsSet={spawnPointsSet}
    />,
    { wrapper: i18nWrapper(i18n) }
  )

function Harness({ boardId }: { boardId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <BoardMap
      alt="Board of battle 1"
      boardId={boardId}
      disclosureId="test-board"
      isMobile
      onOpenChange={setOpen}
      open={open}
    />
  )
}

describe("BattleBoardPicture", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("draws the board's art under its grid with the battle's spawn set", async () => {
    // LE1_26 ships art; the grid comes from battle-boards.
    await seedGameCatalog({ "battle-boards": [board("LE1_26")] })
    renderPicture("LE1_26", 1)

    const grid = await screen.findByTestId("battle-board-grid")
    expect(grid).toHaveAccessibleName("Board of battle 1")
    expect(screen.getByTestId("battle-board-art")).toHaveAttribute(
      "href",
      expect.stringMatching(/\/curated\/boards_large\/LE1_26\.webp$/)
    )
    const kinds = screen
      .getAllByTestId("battle-board-hex")
      .map((hex) => hex.dataset.hex)
    // Every enemy spawn is marked, not only as many as the player has.
    expect(kinds.filter((kind) => kind === "attacker")).toHaveLength(1)
    expect(kinds.filter((kind) => kind === "defender")).toHaveLength(2)
  })

  it("shows the plain art, lazily loaded, while the board has no grid", () => {
    renderPicture("LE1_27")
    const image = screen.getByRole("img", { name: "Board of battle 1" })
    expect(image).toHaveAttribute(
      "src",
      expect.stringMatching(/\/curated\/boards_large\/LE1_27\.webp$/)
    )
    expect(image).toHaveAttribute("loading", "lazy")
  })

  it("draws the grid alone when the board ships no art, or its art fails to load", async () => {
    await seedGameCatalog({
      "battle-boards": [board("No_Art_Board"), board("LE1_28")],
    })
    const { unmount } = renderPicture("No_Art_Board")
    await screen.findByTestId("battle-board-grid")
    expect(screen.queryByTestId("battle-board-art")).toBeNull()
    unmount()

    renderPicture("LE1_28")
    fireEvent.error(await screen.findByTestId("battle-board-art"))
    expect(screen.getByTestId("battle-board-grid")).toBeInTheDocument()
    expect(screen.queryByTestId("battle-board-art")).toBeNull()
  })

  it("shows Map not available with neither art nor grid, and when plain art fails", () => {
    const { unmount } = renderPicture("No_Art_Board_Either")
    expect(screen.getByTestId("battle-map-unavailable")).toHaveTextContent(
      "Map not available"
    )
    unmount()

    renderPicture("LE1_29")
    fireEvent.error(screen.getByRole("img", { name: "Board of battle 1" }))
    expect(screen.getByTestId("battle-map-unavailable")).toHaveTextContent(
      "Map not available"
    )
  })
})

describe("BoardMap", () => {
  it("keeps the board in a collapsed Map disclosure on mobile", () => {
    render(<Harness boardId="LE1_26" />, { wrapper: i18nWrapper(i18n) })
    const toggle = screen.getByRole("button", { name: "Map" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByTestId("battle-map-image")).toBeNull()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByTestId("battle-map-image")).toHaveAttribute(
      "data-map",
      "LE1_26"
    )
  })
})
