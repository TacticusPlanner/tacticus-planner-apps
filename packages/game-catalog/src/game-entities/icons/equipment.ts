import type { EquipmentId, Rarity } from "@workspace/game-domain"

import { datamineAssetUrl } from "./asset-path"
import type { LayeredIcon } from "./layered"

// Slot codes are free-form strings on the character record (e.g. "I_Crit") — there is no closed
// enum server-side, so unrecognized codes fall back to `undefined` rather than throwing.
const equipmentSlotInfo: Record<string, { slug: string }> = {
  I_Crit: { slug: "crit" },
  I_Block: { slug: "block" },
  I_Booster_Crit: { slug: "booster_crit" },
  I_Booster_Block: { slug: "booster_block" },
  I_Defensive: { slug: "defensive" },
}

export function equipmentSlotIcon(slot: string): string | undefined {
  const info = equipmentSlotInfo[slot]
  return info
    ? datamineAssetUrl(`atlases/ui_icon_itemtype_${info.slug}.webp`)
    : undefined
}

// Layered the same way V1's equipment-icon.tsx does: the item's own art, a rarity-colored frame on
// top, and (for isRelic pieces) an extra relic frame overlay. Equipment ids match their asset
// filename directly (e.g. "I_Block_C002" -> ui_icon_item_I_Block_C002.webp) — no slug transform
// needed, unlike character/mow ids — except for a few the game spells with different capitals.
const equipmentIconOverrides: Record<string, string> = {
  R_Block_DaemonfleshPlate: "R_Block_DaemonFleshPlate",
  R_Crit_Dw02AdvancedBurstCannon: "R_Crit_DW02AdvancedBurstCannon",
}

export const EquipmentIcons = {
  fallback: datamineAssetUrl(`items/ui_icon_item_unknown.webp`),
  icon(id: EquipmentId): string {
    const file = equipmentIconOverrides[id] ?? id
    return datamineAssetUrl(`items/ui_icon_item_${file}.webp`)
  },
  frame(rarity: Rarity): string {
    return datamineAssetUrl(
      `atlases/ui_frame_items_${rarity.toLowerCase()}.webp`
    )
  },
  relicFrame: datamineAssetUrl(`atlases/ui_frame_items_relic.webp`),
} as const

/**
 * An item as the game draws it, as one layered icon: the art centred at 70%, the rarity frame when
 * the rarity is known, and the relic frame over a relic. The same stack as the web app's `ItemIcon`,
 * for places that take an icon rather than a component.
 */
export function equipmentLayeredIcon(
  id: EquipmentId,
  { rarity, isRelic = false }: { rarity?: Rarity; isRelic?: boolean } = {}
): LayeredIcon {
  const full = { left: 0, top: 0, width: 100, height: 100 }
  return {
    layers: [
      {
        src: EquipmentIcons.icon(id),
        left: 15,
        top: 15,
        width: 70,
        height: 70,
      },
      ...(rarity ? [{ src: EquipmentIcons.frame(rarity), ...full }] : []),
      ...(isRelic ? [{ src: EquipmentIcons.relicFrame, ...full }] : []),
    ],
  }
}
