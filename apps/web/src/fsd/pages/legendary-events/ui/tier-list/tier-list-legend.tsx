import { useTranslation } from "react-i18next"
import { Gem } from "lucide-react"

import { HowToRead } from "@/shared/ui"

import { formatMultiplier } from "../../model/tier-list/tier-list.view-model"

/** What the tile marks mean, collapsed under the Heroes toolbar (audit L1, audit 3 L1): the multiplier, the "*" of a
 *  unit's own multiplier, the relic mark and a greyed (not unlocked) hero. */
export function TierListLegend() {
  const { t, i18n } = useTranslation("legendaryEvents")
  // Sample values through the same formatter as the tiles ("1,9×" in de/es/fr).
  const sample = (value: number) => formatMultiplier(value, i18n.language)
  return (
    <HowToRead
      data-testid="tier-list-legend"
      summary={t("tierList.legend.summary")}
    >
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
        <dt className="text-xs text-muted-foreground tabular-nums">
          {sample(1.9)}
        </dt>
        <dd>{t("tierList.legend.multiplier")}</dd>
        <dt className="text-xs font-semibold text-primary tabular-nums">
          {sample(2.1)}*
        </dt>
        <dd>{t("tierList.legend.override")}</dd>
        <dt className="text-muted-foreground">
          <Gem aria-label={t("tierList.relicMark")} className="size-icon-sm" />
        </dt>
        <dd>{t("tierList.legend.relic")}</dd>
        <dt>
          <span
            aria-hidden="true"
            className="block size-icon-sm rounded-full bg-muted-foreground/40"
          />
          <span className="sr-only">{t("tierList.legend.greyed")}</span>
        </dt>
        <dd>{t("tierList.legend.notOwned")}</dd>
      </dl>
    </HowToRead>
  )
}
