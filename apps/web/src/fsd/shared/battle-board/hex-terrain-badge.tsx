import { BanIcon } from "lucide-react"
import {
  terrainBadge,
  terrainBadgeFrame,
  tileIcon,
} from "@workspace/game-catalog"
import type { TerrainBadge, TileIcon } from "@workspace/game-catalog"

import type { BattleBoardGrid, BoardCell } from "./board-geometry"
import { hexFacts } from "./hex-facts"

/** The game's framed badge for each terrain that has one. */
const TERRAIN_BADGES: Partial<Record<string, TerrainBadge>> = {
  Grass: "normal",
  DryBush: "tallGrass",
  Swamp: "razorWire",
  BrokenIce: "brokenIce",
  Trench: "trench",
}

/** Terrain the game ships a glyph but no framed badge for: drawn on the game's empty frame. */
const FRAMED_GLYPHS: Partial<Record<string, TileIcon>> = {
  Bridge: "bridge",
  FirstAid: "healing",
}

/**
 * A terrain's badge as the game draws it: its framed hex badge, or its glyph on the game's empty
 * hex frame, or (water, walls: no glyph) a "no entry" mark on that frame.
 */
function TerrainGlyph({ terrain }: { terrain: string }) {
  const badge = TERRAIN_BADGES[terrain]
  if (badge) {
    return (
      <img
        alt=""
        className="size-icon-2xl shrink-0 object-contain"
        data-testid="battle-board-terrain-glyph"
        src={terrainBadge(badge)}
      />
    )
  }
  const glyph = FRAMED_GLYPHS[terrain]
  return (
    <span className="relative flex size-icon-2xl shrink-0 items-center justify-center">
      <img
        alt=""
        className="absolute inset-0 size-full object-contain"
        src={terrainBadgeFrame()}
      />
      {glyph ? (
        <img
          alt=""
          className="relative size-icon-lg object-contain"
          data-testid="battle-board-terrain-glyph"
          src={tileIcon(glyph)}
        />
      ) : (
        <BanIcon
          aria-hidden
          className="relative size-icon text-(--overlay-foreground)"
        />
      )}
    </span>
  )
}

/**
 * The badge of a board hex's terrain, drawn left of its name as the game's hex info does (nothing
 * off the grid).
 */
export function HexTerrainBadge({
  board,
  cell,
}: {
  board: BattleBoardGrid
  cell: BoardCell
}) {
  const facts = hexFacts(board, cell)
  return facts ? <TerrainGlyph terrain={facts.terrain} /> : null
}

/**
 * The game's High Ground badge, drawn right of a raised hex's name as the game's hex info does
 * (nothing on a hex at or below the board's ground).
 */
export function HexHighGroundBadge({
  board,
  cell,
}: {
  board: BattleBoardGrid
  cell: BoardCell
}) {
  const facts = hexFacts(board, cell)
  if (!facts || facts.levelsAboveGround <= 0) return null
  return (
    <img
      alt=""
      className="ml-auto size-icon-2xl shrink-0 object-contain"
      data-testid="battle-board-high-ground-badge"
      src={terrainBadge("highGround")}
    />
  )
}
