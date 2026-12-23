import { useTranslation } from "react-i18next"

import { formatEventCountdown } from "@/shared/lib"

import type { ReadinessCountdown } from "../../model/readiness-view"

/** A countdown in words at the estimate's `nowMs`: "in 4h 12m", "Full", or "—" when the time is unknown. */
export function useCountdownText(nowMs: number, locale: string) {
  const { t } = useTranslation("guildPerformance")
  return (next: ReadinessCountdown) => {
    if (next.kind === "full") return t("readiness.full")
    if (next.kind === "unknown") return "—"
    return t("readiness.in", {
      time: formatEventCountdown(next.targetMs, nowMs, locale, {
        narrow: true,
        withHours: true,
      }),
    })
  }
}
