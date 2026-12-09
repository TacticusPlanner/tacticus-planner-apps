import type { GameIcon } from "@workspace/game-catalog"

/** One resource chip: an icon and a figure, its name in a hint (`ResourceChipList`). */
export type ResourceChip<TKind extends string = string> = {
  key: string
  kind: TKind
  icon: GameIcon | undefined
  /** Full localized resource name, used in the tooltip and the accessible name. */
  name: string
  /** Available/needed quantities (Machine of War materials): shows "a/n", the label reads "a of n". */
  pool?: { available: number; needed: number }
  /** The raw count behind `text` (summed when chips fold into one). */
  quantity?: number
  /** Display text beside the icon (a formatted quantity, or a range). */
  text: string
  /** Shortened text shown instead of `text` when they differ (gold: "42k"); the label keeps the full value. */
  display?: string
  /** Extra tooltip line (the energy chip's standalone figures). */
  hint?: string
  /** Per-rarity chips folded into this one (UserJot "Improve goals table layout"): the chip shows
   *  their total and opens a popover listing each rarity. */
  parts?: ResourceChip<TKind>[]
}

/**
 * Per-rarity chips of one kind, folded: two or more become one chip with the highest rarity's art
 * (the last part) and the given total, listing each rarity in a popover; a lone chip stays as is.
 */
export function foldResourceChips<TKind extends string>(
  parts: ResourceChip<TKind>[],
  total: Omit<ResourceChip<TKind>, "parts" | "icon">
): ResourceChip<TKind>[] {
  const top = parts.at(-1)
  if (parts.length < 2 || !top) return parts
  return [{ icon: top.icon, ...total, parts }]
}
