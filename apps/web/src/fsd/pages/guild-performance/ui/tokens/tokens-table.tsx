import { useRef } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { fmtDecimal, StatusChip } from "@/entities/guild-raid/performance"
import { CaptureButton, TruncatedText } from "@/shared/ui"

import type {
  TokensCellView,
  TokensColumn,
  TokensGuildRow,
  TokensRowView,
  TokensSort,
  TokensView,
} from "../../model/tokens-view"
import { LIVE_CLASS, toneOf } from "./tokens-tone"

export type TokensKind = "tokens" | "bombs"

/** The player column's width; the sticky Avg column starts where it ends. */
const LABEL_WIDTH = "w-40 min-w-40 max-w-40"
const AVG_LEFT = "left-40"

/**
 * One Tokens or Bombs table (spec: guild-performance-tokens): the player and Avg columns stay put while the seasons
 * scroll sideways, the live season comes last, and the Guild average row closes it. Both tables share `sort`.
 */
export function TokensTable({
  kind,
  view,
  rows,
  sort,
  onSort,
  locale,
}: {
  kind: TokensKind
  view: TokensView
  /** The rows in `sort`'s order. */
  rows: readonly TokensRowView[]
  sort: TokensSort
  onSort: (column: "avg" | number) => void
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const card = useRef<HTMLElement>(null)
  const title = t(
    kind === "tokens" ? "tokens.tokensTitle" : "tokens.bombsTitle"
  )
  const note =
    kind === "bombs"
      ? t("tokens.bombsNote")
      : view.sameTokensPerSeason
        ? t("tokens.outOf", { count: view.maxTokens })
        : null
  const seasonLabel = (column: TokensColumn) =>
    t("tokens.season", { season: column.season })

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4"
      data-testid={kind === "tokens" ? "tokens-table" : "tokens-bombs"}
      ref={card}
    >
      <header className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {note ? (
          <span className="flex-1 text-xs text-muted-foreground">{note}</span>
        ) : (
          <span className="flex-1" />
        )}
        <CaptureButton
          fileName={`tokens-${kind}`}
          label={t("capture", { name: title })}
          target={card}
        />
      </header>
      <div className="overflow-x-auto">
        <table className="w-max min-w-full border-separate border-spacing-0 text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th
                className={cn(
                  "sticky left-0 z-20 bg-card px-2 py-1.5 text-left font-medium",
                  LABEL_WIDTH
                )}
                scope="col"
              >
                {t("tokens.player")}
              </th>
              <SortHeader
                className={cn("sticky z-20 border-r bg-card", AVG_LEFT)}
                column="avg"
                label={t("tokens.avg")}
                onSort={onSort}
                sort={sort}
                tooltip={t("tokens.avgTooltip")}
              />
              {view.columns.map((column, index) => (
                <SortHeader
                  column={index}
                  key={column.season}
                  label={seasonLabel(column)}
                  onSort={onSort}
                  sort={sort}
                >
                  {column.live ? <StatusChip kind="live" /> : null}
                  {kind === "tokens" && !view.sameTokensPerSeason ? (
                    <span className="font-normal">
                      {t("tokens.ofCount", { count: column.tokensPerSeason })}
                    </span>
                  ) : null}
                </SortHeader>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <PlayerRow
                key={row.key}
                kind={kind}
                locale={locale}
                row={row}
                seasonLabel={seasonLabel}
                view={view}
              />
            ))}
            <GuildRow
              columns={view.columns}
              guild={view.guild}
              kind={kind}
              locale={locale}
            />
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SortHeader({
  column,
  label,
  sort,
  onSort,
  tooltip,
  className,
  children,
}: {
  column: "avg" | number
  label: string
  sort: TokensSort
  onSort: (column: "avg" | number) => void
  tooltip?: string
  className?: string
  children?: ReactNode
}) {
  const active = sort.by === column ? sort.direction : null
  const button = (
    <Pressable
      className="inline-flex items-center gap-1 font-medium whitespace-nowrap hover:text-foreground"
      onClick={() => onSort(column)}
      type="button"
    >
      {label}
      {active === "desc" ? (
        <ArrowDown aria-hidden className="size-icon-xs" />
      ) : active === "asc" ? (
        <ArrowUp aria-hidden className="size-icon-xs" />
      ) : null}
    </Pressable>
  )
  return (
    <th
      aria-sort={
        active === "desc"
          ? "descending"
          : active === "asc"
            ? "ascending"
            : undefined
      }
      className={cn("px-2 py-1.5 text-right", className)}
      data-testid={`tokens-sort-${column}`}
      scope="col"
    >
      <span className="inline-flex flex-col items-end gap-0.5">
        {tooltip ? (
          <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent>{tooltip}</TooltipContent>
          </Tooltip>
        ) : (
          button
        )}
        {children}
      </span>
    </th>
  )
}

function PlayerRow({
  kind,
  row,
  view,
  locale,
  seasonLabel,
}: {
  kind: TokensKind
  row: TokensRowView
  view: TokensView
  locale: string
  seasonLabel: (column: TokensColumn) => string
}) {
  const { t } = useTranslation("guildPerformance")
  const name = row.player.label ?? ""
  const cells = kind === "tokens" ? row.tokens : row.bombs
  const avg = kind === "tokens" ? row.avgTokens : row.avgBombs
  const tint = row.player.isCaller ? "bg-primary/5" : ""
  return (
    <tr
      className={tint}
      data-caller={row.player.isCaller || undefined}
      data-testid="tokens-row"
    >
      <th
        className={cn(
          "sticky left-0 z-10 border-t bg-card px-2 py-1.5 text-left font-normal",
          LABEL_WIDTH
        )}
        scope="row"
      >
        <span
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            row.player.isCaller && "font-medium"
          )}
        >
          <TruncatedText>{name}</TruncatedText>
          {row.player.isCaller ? <StatusChip kind="you" /> : null}
          {row.player.isFormer ? <StatusChip kind="former" /> : null}
        </span>
      </th>
      <ValueCell
        avg
        cell={avg}
        className={cn("sticky z-10 border-r bg-card", AVG_LEFT)}
        label={t("tokens.cell", {
          player: name,
          column: t("tokens.avg"),
          value: fmtDecimal(avg.value, 1, locale),
          band: bandName(t, avg),
        })}
        locale={locale}
        tooltip={t("tokens.avgTooltip")}
      />
      {view.columns.map((column, index) => {
        const cell = cells[index] ?? { value: null, tone: null }
        return (
          <SeasonCell
            cell={cell}
            column={column}
            key={column.season}
            kind={kind}
            locale={locale}
            name={name}
            seasonLabel={seasonLabel(column)}
          />
        )
      })}
    </tr>
  )
}

/** A band's name for a cell's accessible label. */
function bandName(t: TFunction<"guildPerformance">, cell: TokensCellView) {
  if (cell.value === null) return t("tokens.bandNames.none")
  if (cell.tone === null) return ""
  if (cell.tone.kind === "band") return t(`tokens.bandNames.${cell.tone.band}`)
  return t("tokens.bandNames.ramp", {
    percent: `${Math.round(cell.tone.at * 100)}%`,
  })
}

function SeasonCell({
  kind,
  cell,
  column,
  name,
  seasonLabel,
  locale,
}: {
  kind: TokensKind
  cell: TokensCellView
  column: TokensColumn
  name: string
  seasonLabel: string
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const value = fmtDecimal(cell.value, 0, locale)
  const band = bandName(t, cell)
  const live = column.live && kind === "tokens" && cell.value !== null
  const tooltip = live
    ? column.day
      ? t("tokens.soFarDay", {
          value,
          n: column.day.n,
          m: column.day.m,
          full: column.bands.fullSpendAt,
        })
      : t("tokens.soFar", { value })
    : undefined
  return (
    <ValueCell
      cell={cell}
      className={column.live ? LIVE_CLASS : undefined}
      label={t("tokens.cell", {
        player: name,
        column: seasonLabel,
        value: cell.value === null ? t("tokens.empty") : value,
        band,
      })}
      locale={locale}
      tooltip={tooltip}
    />
  )
}

function ValueCell({
  cell,
  label,
  locale,
  tooltip,
  className,
  avg = false,
}: {
  cell: TokensCellView
  label: string
  locale: string
  tooltip?: string
  className?: string
  avg?: boolean
}) {
  const tone = toneOf(cell.tone, cell.value === null)
  const text =
    cell.value === null ? "" : fmtDecimal(cell.value, avg ? 1 : 0, locale)
  const content = (
    <span aria-hidden className="block">
      {avg && cell.value === null ? "—" : text}
    </span>
  )
  return (
    <td
      aria-label={label}
      className={cn(
        "min-w-14 border-t px-2 py-1.5 text-right",
        className,
        tone.className
      )}
      data-testid="tokens-cell"
      style={tone.style}
    >
      {tooltip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="block cursor-default">{content}</span>
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      ) : (
        content
      )}
    </td>
  )
}

function GuildRow({
  kind,
  columns,
  guild,
  locale,
}: {
  kind: TokensKind
  columns: readonly TokensColumn[]
  guild: TokensGuildRow
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const cells = kind === "tokens" ? guild.tokens : guild.bombs
  const avg = kind === "tokens" ? guild.avgTokens : guild.avgBombs
  return (
    <tr className="bg-muted/40 font-medium" data-testid="tokens-guild-row">
      <th
        className={cn(
          "sticky left-0 z-10 border-t-2 bg-muted px-2 py-1.5 text-left",
          LABEL_WIDTH
        )}
        scope="row"
      >
        {t("tokens.guildAverage")}
      </th>
      <td
        className={cn(
          "sticky z-10 border-t-2 border-r bg-muted px-2 py-1.5 text-right",
          AVG_LEFT
        )}
      >
        {fmtDecimal(avg, 1, locale)}
      </td>
      {columns.map((column, index) => {
        const value = cells[index] ?? null
        return (
          <td
            className={cn(
              "border-t-2 px-2 py-1.5 text-right",
              value === null && "text-muted-foreground"
            )}
            key={column.season}
          >
            {fmtDecimal(value, 1, locale)}
          </td>
        )
      })}
    </tr>
  )
}
