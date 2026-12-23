import type { TFunction } from "i18next"

import { fmtDecimal } from "@/entities/guild-raid/performance"

import type { SeasonDetails } from "./history-view"

/** The tooltip as one sentence, for assistive technology. */
export function detailsText(
  t: TFunction<"guildPerformance">,
  details: SeasonDetails,
  locale: string
): string {
  const season = t("history.season", { season: details.season })
  if (!details.matched) return `${season}: ${t("history.noMatch")}`
  const parts = details.players.map((player) => {
    const pi =
      player.pi === null
        ? t("history.noHits")
        : fmtDecimal(player.pi, 2, locale)
    const rank =
      player.rank === null || details.ranked === null
        ? ""
        : `, ${t("history.rank", {
            count: player.rank,
            ordinal: true,
            total: details.ranked,
          })}`
    return `${player.label} ${pi}${rank}`
  })
  if (details.median !== null) {
    parts.push(
      `${t("history.median")} ${fmtDecimal(details.median, 2, locale)}`
    )
  }
  return `${season}: ${parts.join("; ")}`
}
