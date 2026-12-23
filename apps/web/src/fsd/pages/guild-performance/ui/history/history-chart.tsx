import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent, SyntheticEvent } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { fmtDecimal } from "@/entities/guild-raid/performance"
import type { GuildRaidHistory } from "@/entities/guild-raid/performance"
import { TruncatedText } from "@/shared/ui"

import {
  endLabels,
  labelledSeasons,
  piY,
  seasonDetails,
  seasonX,
  segments,
  unmatchedRuns,
} from "../../model/history-view"
import type {
  HistoryLine,
  HistoryLineStyle,
  HistoryView,
  SeasonDetails,
} from "../../model/history-view"
import { LINE_STYLE } from "./line-style"

/** A name at a line's end needs about this many pixels of its own. */
const END_LABEL_PX = 16
/** From this many seasons, a phone leaves out every other label. */
const CROWDED_SEASONS = 9
/** A run of unmatched seasons under this share of the plot is too narrow for its text to lie flat. */
const NARROW_RUN = 0.4

/**
 * PI by season as lines (spec: guild-performance-history). One tab stop, a slider over the seasons: the arrows move the
 * crosshair, Enter pins it and Escape lets go, and its value is the season's figures in words. The table under the
 * chart is its text equivalent.
 */
export function HistoryChart({
  view,
  response,
  locale,
  tableId,
}: {
  view: HistoryView
  response: GuildRaidHistory
  locale: string
  tableId: string
}) {
  const { t } = useTranslation("guildPerformance")
  const isMobile = useIsMobile()
  const height = isMobile ? 240 : 320
  const chart = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const count = view.seasons.length
  // A filter change can bring fewer seasons than the one inspected.
  const active = [pinned, hovered].find(
    (index) => index !== null && index < count
  )
  const details = active == null ? null : seasonDetails(view, response, active)
  // Unfocused and not pointed at, the slider still has a value: the newest season's.
  const valueIndex = active ?? count - 1
  const value = seasonDetails(view, response, valueIndex)
  /** The season whose column an event happened in. */
  const seasonAt = (event: SyntheticEvent) => {
    const column = (event.target as Element).closest<HTMLElement>(
      "[data-season-index]"
    )
    return column ? Number(column.dataset.seasonIndex) : null
  }
  const release = () => {
    setPinned(null)
    setHovered(null)
  }

  useEffect(() => {
    if (pinned === null) return
    const onPointerDown = (event: PointerEvent) => {
      if (chart.current?.contains(event.target as Node)) return
      setPinned(null)
      setHovered(null)
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [pinned])

  const onKeyDown = (event: KeyboardEvent) => {
    const from = active ?? count - 1
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowRight": {
        const next = Math.min(
          count - 1,
          Math.max(0, from + (event.key === "ArrowLeft" ? -1 : 1))
        )
        if (pinned === null) setHovered(next)
        else setPinned(next)
        break
      }
      case "Enter":
        setPinned(from)
        break
      case "Escape":
        if (active == null) return
        release()
        break
      default:
        return
    }
    event.preventDefault()
  }

  const names = endLabels(view, END_LABEL_PX / height)
  const labelled = labelledSeasons(
    count,
    isMobile && count >= CROWDED_SEASONS ? 2 : 1
  )
  const top = (pi: number) => `${piY(pi, view) * 100}%`

  return (
    <div
      aria-describedby={tableId}
      aria-label={t("history.chart.label")}
      aria-orientation="horizontal"
      aria-valuemax={view.seasons.at(-1)?.season}
      aria-valuemin={view.seasons[0]?.season}
      aria-valuenow={view.seasons[valueIndex]?.season}
      aria-valuetext={value ? detailsText(t, value, locale) : undefined}
      className="flex rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      data-testid="history-chart"
      onBlur={() => setHovered(null)}
      onClick={(event) => {
        const index = seasonAt(event)
        if (index !== null) setPinned(index)
      }}
      onFocus={() => setHovered((index) => index ?? count - 1)}
      onKeyDown={onKeyDown}
      onPointerLeave={() => setHovered(null)}
      onPointerOver={(event) => {
        if (event.pointerType !== "touch") setHovered(seasonAt(event))
      }}
      ref={chart}
      role="slider"
      tabIndex={0}
    >
      <div
        aria-hidden
        className="relative w-9 shrink-0 text-xs text-muted-foreground tabular-nums"
        style={{ height }}
      >
        {view.ticks.map((tick) => (
          <span
            className="absolute right-2 -translate-y-1/2"
            key={tick}
            style={{ top: top(tick) }}
          >
            {fmtDecimal(tick, 2, locale)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div aria-hidden className="relative" style={{ height }}>
          <svg
            className="absolute inset-0 size-full overflow-visible"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
          >
            {view.ticks.map((tick) => (
              <Rule
                className="text-chart-grid"
                key={tick}
                y={piY(tick, view)}
              />
            ))}
            <Rule className="text-muted-foreground" y={piY(1, view)} />
            {active == null ? null : (
              <line
                className="text-muted-foreground"
                stroke="currentColor"
                vectorEffect="non-scaling-stroke"
                x1={seasonX(active, count) * 100}
                x2={seasonX(active, count) * 100}
                y1={0}
                y2={100}
              />
            )}
            {view.lines.map((line) => (
              <Line key={line.key} line={line} view={view} />
            ))}
          </svg>
          <span
            className="absolute left-1 -translate-y-full text-xs text-muted-foreground"
            style={{ top: top(1) }}
          >
            {t("history.chart.average", { value: fmtDecimal(1, 2, locale) })}
          </span>
          <div className="absolute inset-0 flex">
            {view.seasons.map((season, index) => (
              <div
                className={cn(
                  "flex min-w-0 flex-1 items-center justify-center",
                  !season.matched && "bg-muted/50"
                )}
                data-testid={`history-season-${season.season}`}
                data-season-index={index}
                key={season.season}
              />
            ))}
          </div>
          {unmatchedRuns(view.seasons).map(({ from, to }) => (
            <span
              className="pointer-events-none absolute bottom-1 flex justify-center text-center text-xs text-muted-foreground"
              data-testid="history-no-match"
              key={from}
              style={{
                left: `${(from / count) * 100}%`,
                width: `${((to - from + 1) / count) * 100}%`,
              }}
            >
              <span
                style={
                  (to - from + 1) / count < NARROW_RUN
                    ? { writingMode: "vertical-rl" }
                    : undefined
                }
              >
                {t("history.noMatch")}
              </span>
            </span>
          ))}
          {details && active != null ? (
            <SeasonTooltip
              details={details}
              locale={locale}
              x={seasonX(active, count)}
            />
          ) : null}
        </div>
        <div aria-hidden className="relative h-6 text-xs text-muted-foreground">
          {labelled.map((index) => (
            <span
              className="absolute top-1.5 -translate-x-1/2 tabular-nums"
              data-testid="history-season-label"
              key={index}
              style={{ left: `${seasonX(index, count) * 100}%` }}
            >
              {view.seasons[index]?.season}
            </span>
          ))}
        </div>
      </div>
      {names.length > 0 ? (
        <div
          aria-hidden
          className="relative w-18 shrink-0 text-xs md:w-32"
          style={{ height }}
        >
          {names.map(({ key, label, style, y }) => (
            <span
              className="absolute left-1.5 flex w-full -translate-y-1/2 items-center gap-1 pr-1.5"
              data-testid="history-line-name"
              key={key}
              style={{ top: `${y * 100}%` }}
            >
              <LineSwatch className="w-2" style={style} />
              <span className="truncate">{label}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Rule({ y, className }: { y: number; className: string }) {
  return (
    <line
      className={className}
      stroke="currentColor"
      vectorEffect="non-scaling-stroke"
      x1={0}
      x2={100}
      y1={y * 100}
      y2={y * 100}
    />
  )
}

/** A line broken at its gaps. A point between two gaps is a zero-length stroke, which round caps draw as a dot. */
function Line({ line, view }: { line: HistoryLine; view: HistoryView }) {
  const { className, width, dash } = LINE_STYLE[line.style]
  const count = view.seasons.length
  const at = ({ index, pi }: { index: number; pi: number }) =>
    `${seasonX(index, count) * 100} ${piY(pi, view) * 100}`
  return (
    <g
      className={className}
      data-line={line.style}
      data-testid="history-line"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {segments(line.values).map((run) => {
        const dot = run.length === 1
        return (
          <path
            d={`M${run.map(at).join(" L")}${dot ? " h0" : ""}`}
            data-dot={dot || undefined}
            key={run[0]?.index}
            strokeDasharray={dot ? undefined : dash}
            strokeWidth={dot ? width + 5 : width}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
    </g>
  )
}

/** A short piece of a line, for the legend, the names and the tooltip. */
export function LineSwatch({
  style,
  className = "w-5",
}: {
  style: HistoryLineStyle
  className?: string
}) {
  const drawn = LINE_STYLE[style]
  return (
    <svg
      aria-hidden
      className={cn("h-1 shrink-0", drawn.className, className)}
      preserveAspectRatio="none"
    >
      <line
        stroke="currentColor"
        strokeDasharray={drawn.dash}
        strokeWidth={drawn.width}
        x1="0"
        x2="100%"
        y1="50%"
        y2="50%"
      />
    </svg>
  )
}

function SeasonTooltip({
  details,
  x,
  locale,
}: {
  details: SeasonDetails
  x: number
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  // On the crosshair's roomier side, so it stays on the chart.
  const place =
    x <= 0.5
      ? { left: `calc(${x * 100}% + var(--spacing) * 2)` }
      : { right: `calc(${(1 - x) * 100}% + var(--spacing) * 2)` }
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 flex w-max max-w-40 flex-col gap-1 rounded-md border bg-popover p-2 text-xs text-popover-foreground shadow-md md:max-w-60"
      data-testid="history-tooltip"
      style={place}
    >
      <span className="font-semibold">
        {t("history.season", { season: details.season })}
      </span>
      {details.matched ? (
        <>
          {details.players.map((player) => (
            <span className="flex flex-col" key={player.key}>
              <span className="flex items-center gap-1.5">
                <LineSwatch className="w-3" style={player.style} />
                <TruncatedText className="min-w-0 flex-1">
                  {player.label}
                </TruncatedText>
                <span className="font-semibold tabular-nums">
                  {player.pi === null
                    ? t("history.noHits")
                    : fmtDecimal(player.pi, 2, locale)}
                </span>
              </span>
              {player.rank !== null && details.ranked !== null ? (
                <span className="text-right text-muted-foreground">
                  {t("history.rank", {
                    count: player.rank,
                    ordinal: true,
                    total: details.ranked,
                  })}
                </span>
              ) : null}
            </span>
          ))}
          {details.median === null ? null : (
            <span className="flex items-center gap-1.5">
              <LineSwatch className="w-3" style="median" />
              <span className="flex-1">{t("history.median")}</span>
              <span className="font-semibold tabular-nums">
                {fmtDecimal(details.median, 2, locale)}
              </span>
            </span>
          )}
        </>
      ) : (
        <span>{t("history.noMatch")}</span>
      )}
    </div>
  )
}

/** The tooltip as one sentence, for assistive technology. */
function detailsText(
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
