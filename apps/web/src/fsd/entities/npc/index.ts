export type {
  NpcAttackFilter,
  NpcFilters,
  NpcGroup,
  NpcLevelOption,
  NpcRecord,
  NpcStatRow,
  NpcVariation,
} from "./model/types"
export { buildNpcGroups } from "./lib/build-npc-groups"

export { useRarityFromStars } from "./lib/rarity-from-stars"
export { orderLevels } from "./lib/order-levels"
export {
  activeNpcFilterCount,
  emptyNpcFilters,
  filterNpcGroups,
  encounterAllowedByFilters,
  matchesNpcFilters,
  matchingEncounterPlaces,
  matchingVariations,
  variationDamageTypes,
} from "./lib/npc-filters"
export {
  variationMode,
  variationModeLabelKey,
  type NpcVariationMode,
} from "./lib/variation-mode"
export {
  NO_ENCOUNTER_PLACES,
  NPC_ENCOUNTER_SOURCES,
  encounterPlaces,
  encountersOf,
  indexEncounterPlaces,
  indexEncounters,
  npcsAtPlace,
  sortEncountersBySource,
  type EncounterPlace,
  type EncounterPlaceIndex,
  type NpcEncounter,
  type NpcEncounterIndex,
  type NpcEncounterLookup,
} from "./lib/encounters"
export { collapseRanges } from "./lib/number-ranges"
export { useNpcLabels } from "./lib/use-npc-labels"
export {
  useAbilityText as useNpcAbilityText,
  useTraitText as useNpcTraitText,
} from "@/shared/ability-text"
export { NpcPortrait } from "./ui/npc-portrait"
export { npcPortraitSrc, portraitVariationOf } from "./lib/portrait-variation"
export { NpcLevelBadge } from "./ui/npc-level-badge"
export { NpcStatSummary } from "./ui/npc-stat-summary"
export { resolveLadderRow } from "./lib/resolve-ladder-row"
export { npcLibraryHref } from "./lib/library-href"
export { useNpcsById } from "./model/use-npcs-by-id"
export { useNpcPortraitSrc } from "./model/use-npc-portrait-src"
