import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

/**
 * The "Unconfirmed" marker beside game data the planner predicts because the game hasn't released it
 * yet: Adamantine III (its rank-up row repeats Adamantine I → II) and Machine of War ability levels
 * 61-65. `reason` picks the explanation shown in its tooltip on hover.
 */
export function UnconfirmedChip({
  reason,
  className,
}: {
  reason: "rank" | "abilityLevel"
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
