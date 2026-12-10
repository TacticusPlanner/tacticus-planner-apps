import { datamineAssetUrl } from "./asset-path"

// The game's hex-tile glyphs: the hex effects and terrain that ability text names (and the Decoy
// trait, which the game draws as a tile), and the terrain a battle board's hex info shows (normal
// terrain, Tall Grass, Razor Wire, bridges, healing hexes and Broken Ice, which the game draws with
// the ice glyph) with High Ground's elevation glyph.
const tileFiles = {
  bridge: "ui_icon_tile_bridge",
  contaminated: "ui_icon_tile_effect_contaminated",
  decoy: "ui_icon_trait_tile_decoy",
  despoiledGround: "ui_icon_tile_effect_despoiled_ground",
  elevation: "ui_icon_trait_tile_elevation",
  fire: "ui_icon_tile_effect_fire",
  healing: "ui_icon_tile_healing",
  ice: "ui_icon_tile_ice",
  normal: "ui_icon_tile_normal",
  razorWire: "ui_icon_tile_barbwire",
  tallGrass: "ui_icon_tile_drybush",
  trench: "ui_icon_trait_tile_trench",
} as const

export type TileIcon = keyof typeof tileFiles

/** A hex tile's glyph (a terrain or a hex effect). */
export function tileIcon(tile: TileIcon): string {
  return datamineAssetUrl(`atlases/${tileFiles[tile]}.webp`)
}
