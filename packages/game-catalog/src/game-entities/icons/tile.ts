import { datamineAssetUrl } from "./asset-path"

// The game's hex-tile glyphs: the hex effects and terrain that ability text names (and the Decoy
// trait, which the game draws as a tile), and the bridge and healing hex glyphs, which ship no
// framed badge (`terrainBadge`).
const tileFiles = {
  bridge: "ui_icon_tile_bridge",
  contaminated: "ui_icon_tile_effect_contaminated",
  decoy: "ui_icon_trait_tile_decoy",
  despoiledGround: "ui_icon_tile_effect_despoiled_ground",
  fire: "ui_icon_tile_effect_fire",
  healing: "ui_icon_tile_healing",
  ice: "ui_icon_tile_ice",
  trench: "ui_icon_trait_tile_trench",
} as const

export type TileIcon = keyof typeof tileFiles

/** A hex tile's glyph (a terrain or a hex effect). */
export function tileIcon(tile: TileIcon): string {
  return datamineAssetUrl(`atlases/${tileFiles[tile]}.webp`)
}

// The game's framed terrain badges: the glyph on its dark hex with the gold rim, as the game's own
// terrain text and hex info draw them.
const terrainBadgeFiles = {
  brokenIce: "tile_ice",
  highGround: "tile_elevation",
  normal: "tile_normal",
  razorWire: "tile_barbwire",
  tallGrass: "tile_grass",
  trench: "tile_trench",
} as const

export type TerrainBadge = keyof typeof terrainBadgeFiles

/** A terrain's framed hex badge, as the game draws it. */
export function terrainBadge(terrain: TerrainBadge): string {
  return datamineAssetUrl(`fonts/${terrainBadgeFiles[terrain]}.webp`)
}

/** The game's empty framed hex (dark hex, gold rim) a terrain badge is drawn on. */
export function terrainBadgeFrame(): string {
  return datamineAssetUrl("atlases/ui_underlay_hud_tile_frame.webp")
}
