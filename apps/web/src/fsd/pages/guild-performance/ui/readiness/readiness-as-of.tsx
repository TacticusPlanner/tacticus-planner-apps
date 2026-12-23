import { useTranslation } from "react-i18next"

import type { useLiveReadiness } from "@/entities/guild-raid/performance"
import { InfoPopover } from "@/shared/ui"

import { clockTime } from "../../model/clock-time"

export type LiveReadiness = NonNullable<
  ReturnType<typeof useLiveReadiness>["live"]
>

/** Says that the figures are an estimate, how old the hits behind them are, and how it is worked out. */
export function ReadinessAsOf({
  live,
  locale,
}: {
  live: LiveReadiness
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <span
      className="flex items-center gap-1 text-sm text-muted-foreground"
      data-testid="readiness-as-of"
    >
      {live.hitsObservedAt === null
        ? t("readiness.asOfSync")
        : t("readiness.asOf", {
            time: clockTime(
              Date.parse(live.hitsObservedAt),
              live.nowMs,
              locale
            ),
          })}
      <InfoPopover label={t("readiness.estimate.title")}>
        <p>{t("readiness.estimate.regeneration")}</p>
        <p>{t("readiness.estimate.hits")}</p>
        <p>{t("readiness.estimate.bombs")}</p>
        <p>{t("readiness.estimate.range")}</p>
        <p>{t("readiness.estimate.burned")}</p>
      </InfoPopover>
    </span>
  )
}
