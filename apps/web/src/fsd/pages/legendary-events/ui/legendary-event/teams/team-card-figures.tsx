import { useTranslation } from "react-i18next"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type { TeamCardViewModel } from "../../../model/legendary-event/teams/teams.view-model"

/** The team's summed power beside the points left: a placeholder dash while the power data
 *  loads, "—" with the reason for screen readers when the roster is not synced or the power data
 *  is unavailable. */
export function TeamPower({
  card,
  format,
}: {
  card: Pick<TeamCardViewModel, "teamPower" | "teamPowerStatus">
  format: (value: number) => string
}) {
  const { t } = useTranslation("legendaryEvents")
  const state = card.teamPowerStatus
  const reason =
    state === "noRoster"
      ? t("teams.power.noRoster")
      : state === "unavailable"
        ? t("teams.power.unavailable")
        : undefined
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="whitespace-nowrap text-muted-foreground"
          data-state={state}
          data-testid="team-card-power"
        >
          {t("teams.power.label")}{" "}
          {card.teamPower === null ? (
            <>
              <span aria-hidden className="text-foreground">
                —
              </span>
              {reason ? <span className="sr-only">{reason}</span> : null}
            </>
          ) : (
            <span className="text-foreground">{format(card.teamPower)}</span>
          )}
        </span>
      </TooltipTrigger>
      {reason ? <TooltipContent>{reason}</TooltipContent> : null}
    </Tooltip>
  )
}
