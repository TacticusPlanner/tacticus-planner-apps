import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import type { EntityIconSize } from "@/shared/ui"

import { useRaidBossDisplay } from "../lib/use-raid-boss-display"
import { RaidBossPortrait } from "./raid-boss-portrait"

/**
 * A raid encounter's round portrait, named on hover. `slot` (0 boss, 1 left prime, 2 right prime) picks the
 * name; it has no colour of its own: the slot colours are for Loops' bars, which carry a legend.
 */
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

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          aria-label={name}
          className={cn("inline-flex shrink-0 rounded-full", className)}
          role="img"
        >
          <RaidBossPortrait
            name={name}
            size={size}
            src={display.portrait(unitSetId)}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}
