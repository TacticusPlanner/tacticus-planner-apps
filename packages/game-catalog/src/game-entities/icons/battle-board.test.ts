// @vitest-environment node
import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { BATTLE_BOARD_IDS } from "../battle-board-ids"
import { battleBoardImage, battleBoardImageLarge } from "./battle-board"

const shippedIn = (folder: string) =>
  readdirSync(
    fileURLToPath(
      new URL(
        `../../../../../apps/web/public/game_catalog/curated/${folder}/`,
        import.meta.url
      )
    )
  )
    .filter((file) => file.endsWith(".webp"))
    .map((file) => file.slice(0, -".webp".length))
    .toSorted()

describe("battle board art", () => {
  it("resolves a board of any mode to the shared folders", () => {
    // A quest board that had no curated picture, an LE board and a Guild War map-pool board.
    for (const id of ["C4_02", "LE1_26", "EC1_09"]) {
      expect(battleBoardImage(id)).toBe(
        `/game_catalog/curated/boards/${id}.webp`
      )
      expect(battleBoardImageLarge(id)).toBe(
        `/game_catalog/curated/boards_large/${id}.webp`
      )
    }
  })

  it("resolves the guild raid and campaign boards", () => {
    expect(battleBoardImageLarge("GB_support_01")).toBeDefined()
    expect(battleBoardImageLarge("C1_23")).toBeDefined()
  })

  it("returns undefined for a board with no shipped art", () => {
    expect(battleBoardImage("C9_99")).toBeUndefined()
    expect(battleBoardImageLarge("C9_99")).toBeUndefined()
  })

  it.each(["boards", "boards_large"])(
    "lists exactly the boards in the %s directory",
    (folder) => {
      expect([...BATTLE_BOARD_IDS].toSorted()).toEqual(shippedIn(folder))
    }
  )
})
