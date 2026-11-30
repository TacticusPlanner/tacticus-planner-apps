import type { ReactNode } from "react"
import { abilityIcon, rankIcon } from "@workspace/game-catalog"
import type { Progression, Rank } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { ItemIcon } from "@/shared/equipment"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { CompactProgression, EntityIcon } from "@/shared/ui"

import type { ProgressionPart } from "../../../model/compare-chips"
import { useAbilityName } from "../../../model/use-ability-name"

/**
 * A before → after pair drawn with icons. The icons are decorative; `label` is the text a screen
 * reader (and a hover) gets instead, such as "Diamond I → Diamond III".
 */
export function FromToMarks({
  from,
  to,
  label,
  className,
}: {
  from: ReactNode
  to: ReactNode
  label: string
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild disableTouchToggle>
        <span className={cn("inline-flex items-center gap-1", className)}>
          <span aria-hidden className="inline-flex items-center gap-1">
            {from}
            <span className="text-muted-foreground">→</span>
            {to}
          </span>
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** A progression as its rarity icon plus one star icon and the star count (or the wings), the shared
 *  `CompactProgression`. With `emphasis`, the other half is faded: the rarity for ascensions, the
 *  stars for promotions. */
export function ProgressionMark({
  value,
  emphasis,
}: {
  value: Progression
  emphasis?: ProgressionPart
}) {
  return (
    <CompactProgression
      fade={
        emphasis === "stars"
          ? "rarity"
          : emphasis === "rarity"
            ? "stars"
            : undefined
      }
      value={value}
    />
  )
}

export function RankMark({ rank }: { rank: Rank }) {
  return (
    <EntityIcon size="icon" alt="" src={rankIcon(rank)} className="shrink-0" />
  )
}

/** An ability's icon, named by the ability (the compare chips also say it in their label). */
export function AbilityMark({ abilityId }: { abilityId: string }) {
  const name = useAbilityName()(abilityId)
  return (
    <EntityIcon
      size="icon"
      alt={name}
      src={abilityIcon(abilityId)}
      className="shrink-0 rounded-sm"
    />
  )
}

/** An item as the game draws it (art and rarity frame), with its level in the corner. */
export function ItemMark({
  equipmentId,
  level,
}: {
  equipmentId: string
  level: number
}) {
  const read = useCatalogDataset("equipment", toById)
  const item = read.status === "ready" ? read.data.get(equipmentId) : undefined
  return (
    <ItemIcon
      item={item ?? { id: equipmentId, rarity: undefined, isRelic: false }}
      level={level}
      size="icon-lg"
    />
  )
}
