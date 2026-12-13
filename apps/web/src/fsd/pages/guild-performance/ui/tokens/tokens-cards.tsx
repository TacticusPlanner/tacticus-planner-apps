import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { cn } from "@workspace/ui/lib/utils"

import { fmtDecimal, StatusChip } from "@/entities/guild-raid/performance"
import { ToolbarField, TruncatedText } from "@/shared/ui"

import type {
  TokensCellView,
  TokensColumn,
  TokensRowView,
  TokensSort,
  TokensView,
} from "../../model/tokens-view"
import { sortTokensRows } from "../../model/tokens-view"
import { barOf, HATCH_CLASS } from "./tokens-tone"

/** The cards shown before "Show all N players". */
const FIRST_CARDS = 8
/** The seasons a card draws as spark-bars. */
const SPARK_SEASONS = 6

type MobileSort = "lowestAvg" | "highestAvg" | "name"

const SORTS: Record<MobileSort, TokensSort> = {
  lowestAvg: { by: "avg", direction: "asc", metric: "tokens" },
  highestAvg: { by: "avg", direction: "desc", metric: "tokens" },
  name: { by: "label" },
}

/**
 * Tokens on a phone (spec: guild-performance-tokens): one card per player, lowest average first by default, with the
 * newest six seasons as spark-bars, then the Guild average card. The first eight show until "Show all".
 */
export function TokensCards({
  view,
  locale,
  pending = [],
}: {
  view: TokensView
  locale: string
  /** Older seasons still loading, oldest first: placeholder bars where the spark-bars have room. */
  pending?: readonly number[]
}) {
  const { t } = useTranslation("guildPerformance")
  const [sort, setSort] = useState<MobileSort>("lowestAvg")
  const [showAll, setShowAll] = useState(false)
  const rows = sortTokensRows(view.rows, SORTS[sort])
  const shown = showAll ? rows : rows.slice(0, FIRST_CARDS)
  const spark = view.columns.slice(-SPARK_SEASONS)
  const from = view.columns.length - spark.length
  // Pending seasons are older than every stored one: they take the room the stored ones leave.
  const placeholders = pending.slice(
    Math.max(0, pending.length - (SPARK_SEASONS - spark.length))
  )

  return (
    <section className="flex flex-col gap-3" data-testid="tokens-cards">
      <ToolbarField label={t("tokens.sort.label")} testId="tokens-sort">
        <Select
          onValueChange={(value) => setSort(value as MobileSort)}
          value={sort}
        >
          <SelectTrigger aria-label={t("tokens.sort.label")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {(Object.keys(SORTS) as MobileSort[]).map((key) => (
              <SelectItem key={key} value={key}>
                {t(`tokens.sort.${key}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ul className="flex flex-col gap-2">
        {shown.map((row) => (
          <li key={row.key}>
            <PlayerCard
              columns={spark}
              from={from}
              locale={locale}
              pending={placeholders}
              row={row}
              view={view}
            />
          </li>
        ))}
        <li>
          <GuildCard locale={locale} view={view} />
        </li>
      </ul>
      {rows.length > FIRST_CARDS ? (
        <Button
          className="self-start"
          onClick={() => setShowAll((all) => !all)}
          size="sm"
          variant="outline"
        >
          {showAll
            ? t("tokens.showFirst", { count: FIRST_CARDS })
            : t("tokens.showAll", { count: rows.length })}
        </Button>
      ) : null}
    </section>
  )
}

function PlayerCard({
  row,
  view,
  columns,
  from,
  locale,
  pending,
}: {
  row: TokensRowView
  view: TokensView
  columns: readonly TokensColumn[]
  from: number
  locale: string
  pending: readonly number[]
}) {
  const { t } = useTranslation("guildPerformance")
  const newest = view.columns.at(-1)
  const latest = row.tokens.at(-1)
  const latestText =
    latest?.value == null
      ? "—"
      : newest?.live
        ? t("tokens.soFar", { value: fmtDecimal(latest.value, 0, locale) })
        : fmtDecimal(latest.value, 0, locale)
  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-card p-3",
        row.player.isCaller && "bg-primary/5"
      )}
      data-testid="tokens-card"
    >
      <header className="flex min-w-0 items-center gap-1.5 text-sm">
        <TruncatedText
          className={cn("min-w-0", row.player.isCaller && "font-medium")}
        >
          {row.player.label ?? ""}
        </TruncatedText>
        {row.player.isCaller ? <StatusChip kind="you" /> : null}
      </header>
      <div className="flex items-end gap-3">
        <SparkBars
          cells={row.tokens.slice(from)}
          columns={columns}
          locale={locale}
          pending={pending}
        />
        <div className="ml-auto flex flex-col text-right text-xs text-muted-foreground tabular-nums">
          <span className="text-sm font-medium text-foreground">
            {t("tokens.latest", { value: latestText })}
          </span>
          <span>
            {t("tokens.average", {
              value: fmtDecimal(row.avgTokens.value, 1, locale),
            })}
          </span>
          <span>
            {t("tokens.averageBombs", {
              value: fmtDecimal(row.avgBombs.value, 1, locale),
            })}
          </span>
        </div>
      </div>
    </article>
  )
}

/** One bar per season, its height the value over the season's tokens. */
function SparkBars({
  cells,
  columns,
  locale,
  pending,
}: {
  cells: readonly TokensCellView[]
  columns: readonly TokensColumn[]
  locale: string
  pending: readonly number[]
}) {
  const { t } = useTranslation("guildPerformance")
  const values = cells
    .map((cell) =>
      cell.value === null
        ? t("tokens.empty")
        : fmtDecimal(cell.value, 0, locale)
    )
    .join(", ")
  return (
    <div
      aria-label={t("tokens.sparkLabel", { count: cells.length, values })}
      className="flex h-10 items-end gap-1"
      role="img"
    >
      {pending.map((season) => (
        <span
          aria-busy="true"
          className="h-full w-3 animate-pulse rounded-sm bg-muted"
          data-testid="tokens-spark-pending"
          key={season}
        />
      ))}
      {columns.map((column, index) => {
        const cell = cells[index]
        if (!cell || cell.value === null) {
          return (
            <span
              className={cn("h-full w-3 rounded-sm border", HATCH_CLASS)}
              key={column.season}
            />
          )
        }
        const bar = barOf(cell.tone)
        const height = Math.min(
          1,
          cell.value / Math.max(1, column.tokensPerSeason)
        )
        return (
          <span
            className="flex h-full w-3 items-end rounded-sm bg-muted"
            key={column.season}
          >
            <span
              className={cn(
                "w-full rounded-sm",
                bar.className,
                column.live &&
                  "border border-dashed border-foreground/70 opacity-70"
              )}
              style={{
                ...bar.style,
                height: `${Math.max(4, height * 100)}%`,
              }}
            />
          </span>
        )
      })}
    </div>
  )
}

function GuildCard({ view, locale }: { view: TokensView; locale: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <article
      className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3 text-sm font-medium"
      data-testid="tokens-guild-card"
    >
      <span className="flex-1">{t("tokens.guildAverage")}</span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t("tokens.average", {
          value: fmtDecimal(view.guild.avgTokens, 1, locale),
        })}
        {" · "}
        {t("tokens.averageBombs", {
          value: fmtDecimal(view.guild.avgBombs, 1, locale),
        })}
      </span>
    </article>
  )
}
