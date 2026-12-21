import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import type { TokensLegendEntry } from "../../model/tokens-view"
import { BAND_FILL, HATCH_CLASS } from "./tokens-tone"

/** What the cells' colours mean, above the tables or cards. */
export function TokensLegend({
  entries,
}: {
  entries: readonly TokensLegendEntry[]
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <ul
      aria-label={t("tokens.legendLabel")}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
      data-testid="tokens-legend"
    >
      {entries.map((entry) => (
        <li
          className="flex items-center gap-1.5"
          key={entry.kind === "band" ? entry.band : entry.kind}
        >
          <span
            aria-hidden
            className={cn(
              "size-3 shrink-0 rounded-sm",
              entry.kind === "band"
                ? BAND_FILL[entry.band]
                : entry.kind === "hatch"
                  ? cn("border", HATCH_CLASS)
                  : "bg-linear-to-r from-band-below to-band-above"
            )}
          />
          {entry.kind === "band"
            ? t(`tokens.legend.${entry.band}`, {
                from: entry.from,
                to: entry.to,
              })
            : t(`tokens.legend.${entry.kind}`)}
        </li>
      ))}
    </ul>
  )
}
