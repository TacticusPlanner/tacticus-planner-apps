import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import type { EntityIconSize } from "@/shared/ui"

import { useRaidBossDisplay } from "../lib/use-raid-boss-display"
import { RaidBossPortrait } from "./raid-boss-portrait"

/** 0 boss, 1 left prime, 2 right prime. */
type EncounterSlot = 0 | 1 | 2

const slotBorder: Record<EncounterSlot, string> = {
  0: "border-slot-boss",
  1: "border-slot-left",
  2: "border-slot-right",
}

/** A raid encounter's square portrait, bordered in its slot colour and named on hover. */
export function EncounterIcon({
  unitSetId,
  slot,
  size = "portrait-sm",
  className,
}: {
  unitSetId: string
  slot: number
  size?: EntityIconSize
  className?: string
}) {
  const display = useRaidBossDisplay()
  const name = display.encounterName(unitSetId, slot)
  const border = slotBorder[slot === 1 || slot === 2 ? slot : 0]

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          aria-label={name}
          className={cn(
            "inline-flex shrink-0 rounded-lg border-2",
            border,
            className
          )}
          role="img"
        >
          <RaidBossPortrait
            name={name}
            rounded="lg"
            size={size}
            src={display.portrait(unitSetId)}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}
