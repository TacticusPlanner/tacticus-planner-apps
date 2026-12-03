import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { band, fmtCompact, ratioTo } from "../lib/format"
import { bandFillClass } from "../lib/band-classes"

export type SpreadPoint = {
  key: string
  damage: number
  /** The guild average on this hit's own encounter, which colours the dot. */
  encounterAverage: number | null
  isCaller?: boolean
}

/**
 * Every hit as a dot on a 0–max axis, with a dashed line at the guild average, so outliers stand out.
 * Dots are coloured by band against each hit's own encounter average, at full opacity so each band
 * keeps 4.4:1 or more against the track in both themes. While others' dots are on the strip, the
 * caller's are larger, drawn on top and ringed in the text colour behind a card-coloured gap (the
 * band colours sit too close to the accent for a coloured ring to show). The data is also in the hit
 * table, so the strip is one labelled image.
 */
export function SpreadStrip({
  points,
  average,
  locale,
  className,
}: {
  points: readonly SpreadPoint[]
  average: number | null
  locale: string
  className?: string
}) {
  const { t } = useTranslation("guildPerformance")
  const max = Math.max(1, ...points.map((point) => point.damage))
  // Marking the caller only means something beside others' hits.
  const marksCaller =
    points.some((point) => point.isCaller) &&
    points.some((point) => !point.isCaller)
  const position = (value: number) => `${Math.min(100, (value / max) * 100)}%`

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div
        aria-label={t("spread.label", {
          count: points.length,
          average: fmtCompact(average, locale),
        })}
        className="relative h-8 rounded-md bg-muted/50"
        role="img"
      >
        {points.map((point) => {
          const ratio = ratioTo(point.damage, point.encounterAverage)
          const mine = marksCaller && point.isCaller === true
          return (
            <span
              className={cn(
                "absolute top-1/2 size-2 -translate-1/2 rounded-full",
                ratio == null
                  ? "bg-muted-foreground"
                  : bandFillClass[band(ratio)],
                mine &&
                  "z-10 size-3 ring-2 ring-foreground ring-offset-1 ring-offset-card"
              )}
              data-caller={mine ? "true" : undefined}
              key={point.key}
              style={{ left: position(point.damage) }}
            />
          )
        })}
        {average != null ? (
          <span
            className="absolute inset-y-0 border-l-2 border-dashed border-foreground/70"
            style={{ left: position(average) }}
          />
        ) : null}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>0</span>
        {average != null ? (
          <span>
            {t("spread.average")} {fmtCompact(average, locale)}
          </span>
        ) : null}
        <span>{fmtCompact(max, locale)}</span>
      </div>
    </div>
  )
}
