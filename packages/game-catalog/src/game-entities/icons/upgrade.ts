import type { Rarity, UpgradeId } from "@workspace/game-domain"

import { datamineAssetUrl } from "./asset-path"
import type { IconLayer, LayeredIcon } from "./layered"

// The game's crafted-material badge: its corner plate with the hammer on it.
const CRAFTED_BADGE: LayeredIcon = {
  layers: [
    {
      src: datamineAssetUrl(`atlases/ui_underlay_upgrades_corner.webp`),
      left: 0,
      top: 0,
      width: 100,
      height: 100,
    },
    {
      src: datamineAssetUrl(`atlases/ui_icon_hammer.webp`),
      left: 6,
      top: 50,
      width: 45,
      height: 45,
    },
  ],
}

export const UpgradeIcons = {
  fallback: datamineAssetUrl(`atlases/ui_icon_upgrade_unknown.webp`),
  // Background plate rendered behind every upgrade material icon (see V1's upgrade-image.tsx).
  underlay: datamineAssetUrl(`atlases/ui_underlay_upgrades.webp`),
  // Badge overlaid on the bottom-left corner of a crafted (non-base) upgrade's icon.
  craftedBadge: CRAFTED_BADGE,
  icon(id: UpgradeId): string {
    return datamineAssetUrl(`upgrades/ui_icon_upgrade_${id}.webp`)
  },
  // Rarity-colored border rendered on top of the upgrade material icon.
  frame(rarity: Rarity): string {
    return datamineAssetUrl(
      `atlases/ui_frame_upgrades_${rarity.toLowerCase()}.webp`
    )
  },
} as const

/**
 * An upgrade material as the game draws it, as one layered icon: the underlay plate, the material,
 * the rarity frame when the rarity is known, and the crafted badge for a crafted material. The same
 * stack as the web app's `UpgradeIcon`, for places that take an icon rather than a component.
 */
export function upgradeLayeredIcon(
  id: UpgradeId,
  { rarity, crafted = false }: { rarity?: Rarity; crafted?: boolean } = {}
): LayeredIcon {
  const full = { left: 0, top: 0, width: 100, height: 100 }
  return {
    layers: [
      { src: UpgradeIcons.underlay, ...full },
      { src: UpgradeIcons.icon(id), left: 11, top: 11, width: 78, height: 78 },
      ...(rarity ? [{ src: UpgradeIcons.frame(rarity), ...full }] : []),
      ...(crafted
        ? placeLayers(UpgradeIcons.craftedBadge, {
            left: 0,
            top: 60,
            width: 40,
            height: 40,
          })
        : []),
    ],
  }
}

/** A layered icon's sprites moved into a box inside another icon's square (all in percent). */
function placeLayers(
  icon: LayeredIcon,
  box: Pick<IconLayer, "left" | "top" | "width" | "height">
): IconLayer[] {
  return icon.layers.map((layer) => ({
    ...layer,
    left: box.left + (layer.left * box.width) / 100,
    top: box.top + (layer.top * box.height) / 100,
    width: (layer.width * box.width) / 100,
    height: (layer.height * box.height) / 100,
  }))
}
