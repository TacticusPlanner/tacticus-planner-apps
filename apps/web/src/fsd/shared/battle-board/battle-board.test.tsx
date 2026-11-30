import { useState } from "react"
import userEvent from "@testing-library/user-event"
import { guildWarFixture } from "@workspace/game-catalog/testing"
import { describe, expect, it } from "vitest"

import { render, screen, within } from "@/test/render"

import { required } from "../lib"

import { BattleBoard } from "./battle-board"
import type { BoardCell } from "./board-geometry"
import { BattleBoardHexDetails } from "./hex-details"

const board = required(
  guildWarFixture[0]?.maps.find((map) => map.boardId === "EC1_09")?.board,
  "board EC1_09"
)
const firstDefender = required(board.defenderSpawns[0], "defender spawn")

/** A zoomed board whose hexes can be picked, with the picked hex's details under it. */
function PickableBoard() {
  const [selected, setSelected] = useState<BoardCell | null>(null)
  return (
    <>
      <BattleBoard
        alt="Map 1"
        board={board}
        fit="contain"
        numberSlots
        onSelect={setSelected}
        selected={selected}
        src="/board.webp"
        units={[{ ...firstDefender, src: "/unit.webp", label: "Calgar" }]}
      />
      <BattleBoardHexDetails board={board} cell={selected} />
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

  it("shows a picked hex's terrain and moves the pick with the arrow keys", async () => {
    const user = userEvent.setup()
    render(<PickableBoard />)
    expect(screen.getByTestId("battle-board-hex-details")).toHaveTextContent(
      "Tap a hex to see its terrain."
    )
    const slot = screen.getByRole("button", { name: /Enemy slot 1$/ })
    await user.click(slot)
    expect(slot).toHaveAttribute("aria-current", "true")
    const details = screen.getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("Enemy slot 1")
    expect(details).toHaveTextContent(
      `Column ${firstDefender.column + 1}, row ${firstDefender.row + 1}`
    )

    // Down moves towards the attacker's side, one row at a time.
    await user.keyboard("{ArrowDown}")
    expect(details).toHaveTextContent(
      `Column ${firstDefender.column + 1}, row ${firstDefender.row}`
    )
    expect(
      screen.getByRole("button", {
        name: new RegExp(
          `^Column ${firstDefender.column + 1}, row ${firstDefender.row},`
        ),
      })
    ).toHaveFocus()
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
  it("describes terrain in the game's words, and high ground", () => {
    const raised = {
      ...board,
      tiles: board.tiles.map((tile) => ({
        ...tile,
        terrain: "Swamp",
        elevation: 3,
      })),
    }
    render(
      <BattleBoardHexDetails board={raised} cell={{ column: 3, row: 4 }} />
    )
    const details = screen.getByRole("region", { name: "Hex details" })
    expect(details).toHaveTextContent("Razor Wire")
    expect(details).toHaveTextContent("50% more Damage while on Razor Wire")
    expect(details).toHaveTextContent("1 level above the ground")
    expect(details).toHaveTextContent("High Ground")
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
    expect(details).toHaveTextContent("Water")
    expect(details).toHaveTextContent("No unit can enter this hex.")
    expect(details).toHaveTextContent("1 level below the ground")
  })
})
