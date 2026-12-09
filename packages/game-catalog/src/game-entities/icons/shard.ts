import type { UnitId } from "@workspace/game-domain"

import { datamineAssetUrl } from "./asset-path"
import { characterIcon } from "./character"
import type { LayeredIcon } from "./layered"

// Regular vs Mythic shard icon — a unit's ascension cost switches currency once its progression
// reaches the Mythic tier (see goals' isMythicProgression), so callers showing a shard count pick
// whichever icon matches.
export function shardIcon(kind: "Regular" | "Mythic"): string {
  return kind === "Mythic"
    ? datamineAssetUrl(`atlases/ui_icon_character_shard_mythic_empty.webp`)
    : datamineAssetUrl(`atlases/ui_icon_character_shard_empty.webp`)
}

/** A character's own shard as the game draws it: the shard wreath with the hero's round portrait
 *  inside (V1's `UnitShardIcon`). The wreath is 242×210, centred in the square box; the portrait sits
 *  at 76% of the box, centred. Undefined when the character has no portrait. */
export function characterShardIcon(
  id: UnitId,
  kind: "Regular" | "Mythic" = "Regular"
): LayeredIcon | undefined {
  const portrait = characterIcon(id)
  if (!portrait) return undefined
  return {
    layers: [
      { src: shardIcon(kind), left: 0, top: 6.6, width: 100, height: 86.8 },
      { src: portrait, left: 11.8, top: 11.8, width: 76.4, height: 76.4 },
    ],
  }
}
