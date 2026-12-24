import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

export type UnconfirmedReason = "rank" | "abilityLevel"

/**
 * The "Unconfirmed" marker beside game data the planner predicts because the game hasn't released it
 * yet: Adamantine III (its rank-up row repeats Adamantine I → II) and Machine of War ability levels
 * 61-65. `reason` picks the explanation shown in its tooltip on hover.
 */
export function UnconfirmedChip({
  reason,
  className,
}: {
  reason: UnconfirmedReason
  className?: string
}) {
  const { t } = useTranslation("progression")
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          className={cn(
            "h-4 bg-warning px-1.5 text-2xs text-warning-foreground",
            className
          )}
          data-testid="unconfirmed-chip"
        >
          {t("unconfirmed.label")}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{t(`unconfirmed.${reason}`)}</TooltipContent>
    </Tooltip>
  )
}

/** The chip with its explanation written out, for a list or calculator whose figures are predicted. */
export function UnconfirmedNote({ reason }: { reason: UnconfirmedReason }) {
  const { t } = useTranslation("progression")
  return (
    <p
      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
      data-testid="unconfirmed-note"
    >
      <UnconfirmedChip reason={reason} />
      {t(`unconfirmed.${reason}`)}
    </p>
  )
}
