import { useTranslation } from "react-i18next"
import { ChevronsDown } from "lucide-react"

import { HintTrigger, ProgressionSummary } from "@/shared/ui"

import type { QuestUnitLevel } from "../model/quest-team"

/**
 * The mark on a unit the tier's cap lowers (feedback round 3): a "lowered" icon that, tapped or
 * hovered, shows the unit's own rarity, stars and rank next to what it fights at here.
 */
export function QuestAboveCapHint({
  name,
  own,
  capped,
}: {
  name: string
  own: QuestUnitLevel
  capped: QuestUnitLevel
}) {
  const { t } = useTranslation("quest")
  return (
    <HintTrigger
      className="shrink-0 text-muted-foreground"
      data-testid="quest-above-cap"
      hint={
        <span
          className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1"
          data-testid="quest-above-cap-hint"
        >
          <span>{t("team.aboveCap.own")}</span>
          <ProgressionSummary progression={own.progression} rank={own.rank} />
          <span>{t("team.aboveCap.here")}</span>
          <ProgressionSummary
            progression={capped.progression}
            rank={capped.rank}
          />
        </span>
      }
      label={t("team.aboveCap.label", { name })}
      touchTarget
    >
      <ChevronsDown aria-hidden className="size-icon-sm" />
    </HintTrigger>
  )
}
