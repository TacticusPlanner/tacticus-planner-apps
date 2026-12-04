import type { CampaignId } from "@workspace/game-domain"

/**
 * Display names an export writes next to each id, in the player's UI language. The builders take
 * this as a plain object so tests pass maps instead of i18n; `use-export-names.ts` builds the real
 * one. Every resolver falls back to the id when nothing better is known.
 */
export type ExportNames = {
  unit: (kind: "character" | "mow", unitId: string) => string
  faction: (factionId: string) => string
  upgrade: (upgradeId: string) => string
  equipment: (equipmentId: string) => string
  /** A campaign's full label, e.g. "Indomitus Mirror Elite" or "Death Guard Extremis". */
  campaign: (campaignGroupId: CampaignId, type: string) => string
}

/** Names that are just the ids; for tests and as a safe default. */
export const idNames: ExportNames = {
  unit: (_kind, unitId) => unitId,
  faction: (factionId) => factionId,
  upgrade: (upgradeId) => upgradeId,
  equipment: (equipmentId) => equipmentId,
  campaign: (campaignGroupId, type) => `${campaignGroupId} ${type}`,
}

const collator = new Intl.Collator(undefined, { sensitivity: "base" })

/** Orders records by a display name, then by id so equal names keep a stable order. */
export function byName<T>(name: (item: T) => string, id: (item: T) => string) {
  return (a: T, b: T) => {
    const byDisplayName = collator.compare(name(a), name(b))
    return byDisplayName === 0 ? collator.compare(id(a), id(b)) : byDisplayName
  }
}
