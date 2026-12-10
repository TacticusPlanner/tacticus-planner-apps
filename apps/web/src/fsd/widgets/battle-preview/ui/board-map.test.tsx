import { useState } from "react"
import { MemoryRouter } from "react-router"
import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import type { BattleBoardStorageModel } from "@workspace/game-catalog"
import { beforeAll, describe, expect, it } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"
import { seedGameCatalog } from "@/test/seed"
import { lysanderBattleNpcs } from "@/test/fixtures/lysander-battles"
import { setViewportWidth } from "@/test/viewport"

import { BattleBoardPicture, BoardMap } from "./board-map"
import type { BoardBoss } from "./board-map"
import type { EnemyLineup } from "../model/enemy-placement"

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
    [{ team: 0, column: 1, row: 0, wave: false, secondary: false }],
    [
      { team: 0, column: 0, row: 0, wave: false, secondary: false },
      { team: 1, column: 0, row: 1, wave: false, secondary: false },
      { team: 2, column: 1, row: 1, wave: false, secondary: false },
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

const renderBattle = (
  boardId: string,
  props: { enemyLineup?: EnemyLineup; boss?: BoardBoss }
) =>
  render(
    <MemoryRouter>
      <BattleBoardPicture
        alt="Board of battle 1"
        boardId={boardId}
        spawnPointsSet={1}
        {...props}
      />
    </MemoryRouter>,
    { wrapper: i18nWrapper(i18n) }
  )

describe("BattleBoardPicture enemies", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("stands each enemy on its starting hex, a second faction in purple, and opens its details", async () => {
    setViewportWidth(1280)
    const user = userEvent.setup()
    await seedGameCatalog({
      "battle-boards": [board("C2_01")],
      npcs: lysanderBattleNpcs,
    })
    renderBattle("C2_01", {
      enemyLineup: [
        [{ id: "orksNpc1Grot", ladderIndex: 4 }, null],
        [
          { id: "templBossHelbrecht", ladderIndex: 1 },
          { id: "orksNpc1Grot", ladderIndex: 4 },
        ],
      ],
    })

    const grot = await screen.findByRole("button", { name: /^Grot, / })
    const kinds = screen
      .getAllByTestId("battle-board-hex")
      .map((hex) => hex.dataset.hex)
    expect(kinds.filter((kind) => kind === "rival")).toHaveLength(1)
    expect(screen.getAllByTestId("battle-board-unit")).toHaveLength(2)
    // The second faction's second enemy has no spawn point left: it arrives later.
    expect(screen.getByTestId("battle-map-later")).toHaveTextContent(
      "1 more enemy arrives during the battle."
    )

    await user.click(grot)
    const popover = await screen.findByTestId("battle-board-hex-popover")
    // Titled with the hex's terrain, which comes first; the enemy's details follow it.
    expect(popover).toHaveAccessibleName("Normal Terrain")
    expect(
      within(popover).getByRole("region", { name: "Hex details" })
    ).toBeInTheDocument()
    expect(
      within(popover).getByTestId("battle-enemy-detail")
    ).toHaveTextContent("Grot")
    await user.keyboard("{Escape}")
    expect(
      screen.queryByTestId("battle-board-hex-popover")
    ).not.toBeInTheDocument()
    expect(grot).toHaveFocus()
  })

  it("shows an empty hex's terrain alone", async () => {
    setViewportWidth(1280)
    const user = userEvent.setup()
    await seedGameCatalog({
      "battle-boards": [board("C2_01")],
      npcs: lysanderBattleNpcs,
    })
    renderBattle("C2_01", {
      enemyLineup: [[{ id: "orksNpc1Grot", ladderIndex: 4 }]],
    })
    await screen.findByRole("button", { name: /^Grot, / })
    const empty = screen
      .getAllByRole("button", { name: /^Column / })
      .find((hex) => !/Grot|Blocked/.test(hex.getAttribute("aria-label") ?? ""))
    if (!empty) throw new Error("no empty hex")
    await user.click(empty)
    const popover = await screen.findByTestId("battle-board-hex-popover")
    expect(
      within(popover).getByRole("region", { name: "Hex details" })
    ).toBeInTheDocument()
    expect(within(popover).queryByTestId("battle-enemy-detail")).toBeNull()
  })

  it("opens an enemy's details in a sheet on mobile", async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    await seedGameCatalog({
      "battle-boards": [board("C2_02")],
      npcs: lysanderBattleNpcs,
    })
    renderBattle("C2_02", {
      enemyLineup: [[{ id: "orksNpc1Grot", ladderIndex: 4 }]],
    })

    await user.click(await screen.findByRole("button", { name: /^Grot, / }))
    expect(
      await screen.findByTestId("battle-board-hex-sheet")
    ).toBeInTheDocument()
  })

  it("stands a guild raid boss on every platform it can start on", async () => {
    await seedGameCatalog({
      "battle-boards": [
        {
          ...board("GB_01"),
          bossPlatforms: [
            { size: 1, hexes: [{ column: 0, row: 1 }], initial: true },
            { size: 1, hexes: [{ column: 1, row: 1 }], initial: true },
          ],
        },
      ],
    })
    renderBattle("GB_01", { boss: { name: "Tervigon", src: "/boss.webp" } })

    await screen.findByTestId("battle-board-grid")
    const kinds = screen
      .getAllByTestId("battle-board-hex")
      .map((hex) => hex.dataset.hex)
    expect(kinds.filter((kind) => kind === "boss")).toHaveLength(2)
    expect(screen.getAllByTestId("battle-board-unit")).toHaveLength(2)
    expect(screen.getByTestId("battle-map-notes")).toHaveTextContent(
      "The boss starts on one of the marked spots."
    )
  })
})
