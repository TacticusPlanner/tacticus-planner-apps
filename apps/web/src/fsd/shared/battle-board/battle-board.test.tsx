import { useState } from "react"
import userEvent from "@testing-library/user-event"
import { guildWarFixture } from "@workspace/game-catalog/testing"
import { describe, expect, it } from "vitest"

import { render, screen, within } from "@/test/render"

import { required } from "../lib"

import { BattleBoard, BattleBoardLegend } from "./battle-board"
import { BattleBoardHexDetails } from "./hex-details"
import { BattleBoardHexOverlay } from "./hex-overlay"
import { HexHighGroundBadge, HexTerrainBadge } from "./hex-terrain-badge"
import type { PickedHex } from "./hex-overlay"

const board = required(
  guildWarFixture[0]?.maps.find((map) => map.boardId === "EC1_09")?.board,
  "board EC1_09"
)
const firstDefender = required(board.defenderSpawns[0], "defender spawn")

/** A zoomed board whose hexes can be picked, with the picked hex's details in their popover. */
function PickableBoard({ isMobile = false }: { isMobile?: boolean }) {
  const [picked, setPicked] = useState<PickedHex | null>(null)
  const onCalgar =
    picked?.cell.column === firstDefender.column &&
    picked.cell.row === firstDefender.row
  return (
    <>
      <BattleBoard
        alt="Map 1"
        board={board}
        fit="contain"
        numberSlots
        onSelect={(cell, element) => setPicked({ cell, element })}
        selected={picked?.cell ?? null}
        src="/board.webp"
        units={[{ ...firstDefender, src: "/unit.webp", label: "Calgar" }]}
      />
      <BattleBoardHexOverlay
        board={board}
        isMobile={isMobile}
        onClose={() => setPicked(null)}
        picked={picked}
        slotNumbers
        unit={onCalgar ? <p>Calgar's card</p> : undefined}
      />
    </>
  )
}

describe("BattleBoard", () => {
  it("numbers the enemy slots and stands units on their hexes", () => {
    render(<PickableBoard />)
    const map = screen.getByRole("group", { name: "Map 1" })
    expect(within(map).getAllByTestId("battle-board-slot")).toHaveLength(5)
    expect(
      within(map)
        .getAllByTestId("battle-board-slot")
        .map((slot) => slot.textContent)
        .toSorted((a, b) => a.localeCompare(b))
    ).toEqual(["1", "2", "3", "4", "5"])
    const unit = within(map).getByTestId("battle-board-unit")
    expect(unit).toHaveTextContent("Calgar")
    expect(within(unit).getByTestId("battle-board-unit-art")).toHaveAttribute(
      "href",
      "/unit.webp"
    )
  })

  it("shows a picked hex's terrain first, then who stands on it, and moves the pick with the arrow keys", async () => {
    const user = userEvent.setup()
    render(<PickableBoard />)
    // A hex a unit stands on is picked like any other, named by the unit first.
    const slot = screen.getByRole("button", {
      name: /^Calgar, .*Enemy slot 1$/,
    })
    await user.click(slot)
    expect(slot).toHaveAttribute("aria-current", "true")
    const popover = await screen.findByTestId("battle-board-hex-popover")
    const details = within(popover).getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("Enemy slot 1")
    // Titled with the terrain's name next to the game's badge for it.
    const terrain = required(
      board.tiles.find(
        (tile) =>
          tile.column === firstDefender.column && tile.row === firstDefender.row
      ),
      "Calgar's tile"
    ).terrain
    expect(terrain).toBe("Grass")
    const heading = within(popover).getByTestId("battle-board-hex-title")
    expect(heading).toHaveTextContent("Normal Terrain")
    expect(
      within(heading).getByTestId("battle-board-terrain-glyph")
    ).toHaveAttribute("src", "/game_catalog/datamines/fonts/tile_normal.webp")
    const card = within(popover).getByText("Calgar's card")
    // The terrain comes first, the unit after it.
    expect(
      details.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(slot).toHaveFocus()

    // Down moves towards the attacker's side, one row at a time: the pick (and its details) follow.
    await user.keyboard("{ArrowDown}")
    const below = screen.getByRole("button", {
      name: new RegExp(
        `^Column ${firstDefender.column + 1}, row ${firstDefender.row},`
      ),
    })
    expect(below).toHaveFocus()
    expect(below).toHaveAttribute("aria-current", "true")
    expect(
      within(screen.getByTestId("battle-board-hex-popover")).queryByText(
        "Calgar's card"
      )
    ).toBeNull()
  })

  it("shows a picked hex's details in a sheet on mobile, titled with its terrain", async () => {
    const user = userEvent.setup()
    render(<PickableBoard isMobile />)
    await user.click(screen.getByRole("button", { name: /^Calgar, / }))
    const sheet = await screen.findByTestId("battle-board-hex-sheet")
    const terrain = board.tiles.find(
      (tile) =>
        tile.column === firstDefender.column && tile.row === firstDefender.row
    )?.terrain
    expect(terrain).toBeDefined()
    expect(within(sheet).getByRole("heading")).not.toBeEmptyDOMElement()
    expect(within(sheet).getByText("Calgar's card")).toBeInTheDocument()
  })

  it("draws a picker tile without slots, units or hex buttons", () => {
    render(
      <BattleBoard
        alt="Map 1"
        board={board}
        fit="cover"
        numberSlots
        onSelect={() => {}}
        src="/board.webp"
        units={[{ ...firstDefender, src: "/unit.webp", label: "Calgar" }]}
      />
    )
    const map = screen.getByRole("img", { name: "Map 1" })
    expect(within(map).queryByTestId("battle-board-slot")).toBeNull()
    expect(within(map).queryByTestId("battle-board-unit")).toBeNull()
    expect(within(map).queryByRole("button")).toBeNull()
  })
})

describe("BattleBoardHexDetails", () => {
  it("describes terrain in the game's words with its glyph, and high ground", () => {
    // Every hex at the ground, but one raised a level, with Razor Wire.
    const raised = {
      ...board,
      tiles: board.tiles.map((tile) =>
        tile.column === 3 && tile.row === 4
          ? { ...tile, terrain: "Swamp", elevation: 3, blocked: false }
          : { ...tile, terrain: "Grass", elevation: 2, blocked: false }
      ),
    }
    render(
      <BattleBoardHexDetails board={raised} cell={{ column: 3, row: 4 }} />
    )
    const details = screen.getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("50% more Damage while on Razor Wire")
    expect(details).toHaveTextContent("1 level above the ground")
    expect(details).toHaveTextContent("High Ground")
    render(
      <>
        <HexTerrainBadge board={raised} cell={{ column: 3, row: 4 }} />
        <HexHighGroundBadge board={raised} cell={{ column: 3, row: 4 }} />
        <HexHighGroundBadge board={raised} cell={{ column: 0, row: 0 }} />
      </>
    )
    expect(screen.getByTestId("battle-board-terrain-glyph")).toHaveAttribute(
      "src",
      "/game_catalog/datamines/fonts/tile_barbwire.webp"
    )
    // Only the raised hex carries the High Ground badge.
    expect(
      screen.getByTestId("battle-board-high-ground-badge")
    ).toHaveAttribute(
      "src",
      "/game_catalog/datamines/fonts/tile_elevation.webp"
    )
  })

  it("leaves out plain Normal Terrain's description when a unit stands on the hex", () => {
    const { rerender } = render(
      <BattleBoardHexDetails board={board} cell={{ column: 0, row: 0 }} />
    )
    const grass = board.tiles.find(
      (tile) => tile.column === 0 && tile.row === 0
    )
    if (grass?.terrain !== "Grass") return
    expect(screen.getByRole("region")).toHaveTextContent("no disadvantages")
    rerender(
      <BattleBoardHexDetails
        board={board}
        cell={{ column: 0, row: 0 }}
        withUnit
      />
    )
    expect(screen.getByRole("region")).not.toHaveTextContent("no disadvantages")
  })

  it("explains a wave spawn point", () => {
    const [wave] = board.defenderSpawns
    if (!wave) throw new Error("no defender spawn")
    render(
      <BattleBoardHexDetails
        board={{
          ...board,
          defenderSpawns: [],
          defenderSlots: 0,
          waveSpawns: [wave],
        }}
        cell={wave}
      />
    )
    const details = screen.getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("Wave spawn point")
    expect(details).toHaveTextContent(
      "Enemies arrive on this hex during the battle."
    )
  })

  it("says when no unit can enter a hex", () => {
    const water = {
      ...board,
      tiles: board.tiles.map((tile) => ({
        ...tile,
        terrain: "Water",
        elevation: 1,
      })),
    }
    render(<BattleBoardHexDetails board={water} cell={{ column: 0, row: 0 }} />)
    const details = screen.getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("No unit can enter this hex.")
    expect(details).toHaveTextContent("1 level below the ground")
  })

  it("marks wave spawn points, a second enemy faction and a boss's start apart", () => {
    const [wave, rival, boss] = board.defenderSpawns
    render(
      <BattleBoard
        alt="Map 1"
        board={{
          ...board,
          defenderSpawns: [],
          defenderSlots: 0,
          waveSpawns: wave ? [wave] : [],
          rivalSpawns: rival ? [rival] : [],
          bossPlatforms: boss ? [[boss]] : [],
        }}
        fit="contain"
        src="/board.webp"
      />
    )
    const kinds = screen
      .getAllByTestId("battle-board-hex")
      .map((hex) => hex.dataset.hex)
    expect(kinds.filter((kind) => kind === "wave")).toHaveLength(1)
    expect(kinds.filter((kind) => kind === "rival")).toHaveLength(1)
    expect(kinds.filter((kind) => kind === "boss")).toHaveLength(1)
    expect(kinds).not.toContain("defender")
  })

  it("lists only the hexes a board marks in its legend", () => {
    const [wave] = board.defenderSpawns
    render(
      <BattleBoardLegend
        board={{
          ...board,
          defenderSpawns: [],
          defenderSlots: 0,
          waveSpawns: wave ? [wave] : [],
        }}
      />
    )
    const legend = screen.getByTestId("battle-board-legend")
    expect(legend).toHaveTextContent("Wave spawn point")
    expect(legend).toHaveTextContent("Your deployment")
    expect(legend).not.toHaveTextContent("Enemy deployment")
  })
})
