import { useRef, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"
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
  TokensSlot,
  TokensSort,
  TokensView,
} from "../../model/tokens-view"
import { tokensSlots } from "../../model/tokens-view"
import {
  COLUMN_HOVER_CLASS,
  LIVE_CLASS,
  ROW_HOVER_CLASS,
  toneOf,
} from "./tokens-tone"

export type TokensKind = "tokens" | "bombs"

/** The column under the pointer: Avg, a stored season by its number, or none. */
type HoverColumn = "avg" | number | null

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
  pending = [],
}: {
  kind: TokensKind
  view: TokensView
  /** Older seasons still loading from Tacticus: placeholder columns among the stored ones, by season number. */
  pending?: readonly number[]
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
  // The column under the pointer: its cells and header are veiled, as the row is through `group/row`.
  const [hoverCol, setHoverCol] = useState<HoverColumn>(null)
  const slots = tokensSlots(view.columns, pending)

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
        <table
          className="w-max min-w-full border-separate border-spacing-0 text-sm tabular-nums"
          onMouseLeave={() => {
            setHoverCol(null)
          }}
        >
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th
                className={cn(
                  "sticky left-0 z-20 bg-card px-2 py-1.5 text-left font-medium",
                  LABEL_WIDTH
                )}
                onMouseEnter={() => {
                  setHoverCol(null)
                }}
                scope="col"
              >
                {t("tokens.player")}
              </th>
              <SortHeader
                className={cn(
                  "sticky z-20 border-r bg-card",
                  AVG_LEFT,
                  hoverCol === "avg" && COLUMN_HOVER_CLASS
                )}
                column="avg"
                kind={kind}
                label={t("tokens.avg")}
                onMouseEnter={() => {
                  setHoverCol("avg")
                }}
                onSort={onSort}
                sort={sort}
                tooltip={t("tokens.avgTooltip")}
              />
              {slots.map((slot) =>
                slot.kind === "pending" ? (
                  <th
                    aria-busy="true"
                    className="px-2 py-1.5 text-right font-medium whitespace-nowrap"
                    data-testid="tokens-pending-column"
                    key={slot.season}
                    onMouseEnter={() => {
                      setHoverCol(null)
                    }}
                    scope="col"
                  >
                    <span className="inline-flex items-center gap-1">
                      {t("tokens.season", { season: slot.season })}
                      <Spinner
                        aria-label={t("state.seasonLoading", {
                          season: slot.season,
                        })}
                        className="size-icon-sm"
                      />
                    </span>
                  </th>
                ) : (
                  <SortHeader
                    className={cn(
                      slot.column.live && LIVE_CLASS,
                      hoverCol === slot.season && COLUMN_HOVER_CLASS
                    )}
                    column={slot.season}
                    key={slot.season}
                    kind={kind}
                    label={seasonLabel(slot.column)}
                    onMouseEnter={() => {
                      setHoverCol(slot.season)
                    }}
                    onSort={onSort}
                    sort={sort}
                  >
                    {slot.column.live ? <StatusChip kind="live" /> : null}
                    {kind === "tokens" && !view.sameTokensPerSeason ? (
                      <span className="font-normal">
                        {t("tokens.ofCount", {
                          count: slot.column.tokensPerSeason,
                        })}
                      </span>
                    ) : null}
                  </SortHeader>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <PlayerRow
                hoverCol={hoverCol}
                key={row.key}
                kind={kind}
                onHoverCol={setHoverCol}
                locale={locale}
                row={row}
                seasonLabel={seasonLabel}
                slots={slots}
              />
            ))}
            <GuildRow
              hoverCol={hoverCol}
              onHoverCol={setHoverCol}
              guild={view.guild}
              kind={kind}
              locale={locale}
              slots={slots}
            />
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SortHeader({
  column,
  kind,
  label,
  sort,
  onSort,
  onMouseEnter,
  tooltip,
  className,
  children,
}: {
  column: "avg" | number
  /** The table it heads: the shared sort shows on the header pressed, not on the same column of the other table. */
  kind: TokensKind
  label: string
  sort: TokensSort
  onSort: (column: "avg" | number) => void
  onMouseEnter: () => void
  tooltip?: string
  className?: string
  children?: ReactNode
}) {
  const active =
    sort.by === column && sort.metric === kind ? sort.direction : null
  const button = (
    <Pressable
      className="inline-flex items-center gap-1 font-medium whitespace-nowrap hover:text-foreground"
      onClick={() => onSort(column)}
      type="button"
    >
      {label}
      {active === "desc" ? (
        <ArrowDown aria-hidden className="size-icon-sm" />
      ) : active === "asc" ? (
        <ArrowUp aria-hidden className="size-icon-sm" />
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
      onMouseEnter={onMouseEnter}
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
  slots,
  locale,
  seasonLabel,
  hoverCol,
  onHoverCol,
}: {
  kind: TokensKind
  row: TokensRowView
  slots: readonly TokensSlot[]
  locale: string
  seasonLabel: (column: TokensColumn) => string
  hoverCol: HoverColumn
  onHoverCol: (column: HoverColumn) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const name = row.player.label ?? ""
  const cells = kind === "tokens" ? row.tokens : row.bombs
  const avg = kind === "tokens" ? row.avgTokens : row.avgBombs
  const tint = row.player.isCaller ? "bg-primary/5" : ""
  return (
    <tr
      className={cn("group/row", tint)}
      data-caller={row.player.isCaller || undefined}
      data-testid="tokens-row"
    >
      <th
        className={cn(
          "sticky left-0 z-10 border-t bg-card px-2 py-1.5 text-left font-normal",
          LABEL_WIDTH,
          ROW_HOVER_CLASS
        )}
        onMouseEnter={() => {
          onHoverCol(null)
        }}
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
        </span>
      </th>
      <ValueCell
        avg
        cell={avg}
        className={cn(
          "sticky z-10 border-r bg-card",
          AVG_LEFT,
          ROW_HOVER_CLASS,
          hoverCol === "avg" && COLUMN_HOVER_CLASS
        )}
        label={t("tokens.cell", {
          player: name,
          column: t("tokens.avg"),
          value: fmtDecimal(avg.value, 1, locale),
          band: bandName(t, avg),
        })}
        locale={locale}
        onMouseEnter={() => {
          onHoverCol("avg")
        }}
        tooltip={t("tokens.avgTooltip")}
      />
      {slots.map((slot) => {
        if (slot.kind === "pending") {
          return (
            <PendingCell
              key={slot.season}
              onMouseEnter={() => {
                onHoverCol(null)
              }}
            />
          )
        }
        const cell = cells[slot.index] ?? { value: null, tone: null }
        return (
          <SeasonCell
            cell={cell}
            column={slot.column}
            hovered={hoverCol === slot.season}
            key={slot.season}
            kind={kind}
            locale={locale}
            name={name}
            onMouseEnter={() => {
              onHoverCol(slot.season)
            }}
            seasonLabel={seasonLabel(slot.column)}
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
  hovered,
  onMouseEnter,
}: {
  kind: TokensKind
  cell: TokensCellView
  column: TokensColumn
  hovered: boolean
  onMouseEnter: () => void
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
      className={cn(
        column.live && LIVE_CLASS,
        ROW_HOVER_CLASS,
        hovered && COLUMN_HOVER_CLASS
      )}
      label={t("tokens.cell", {
        player: name,
        column: seasonLabel,
        value: cell.value === null ? t("tokens.empty") : value,
        band,
      })}
      locale={locale}
      onMouseEnter={onMouseEnter}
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
  onMouseEnter,
  avg = false,
}: {
  cell: TokensCellView
  label: string
  locale: string
  tooltip?: string
  className?: string
  onMouseEnter?: () => void
  avg?: boolean
}) {
  // The Avg cell is sticky: its tint sits on its card ground.
  const tone = toneOf(cell.tone, cell.value === null, avg)
  const text =
    cell.value === null ? "" : fmtDecimal(cell.value, avg ? 1 : 0, locale)
  const content = (
    <span aria-hidden className="block">
      {avg && cell.value === null ? "—" : text}
    </span>
  )
  const td = (
    <td
      aria-label={label}
      className={cn(
        "min-w-14 border-t px-2 py-1.5 text-right",
        tooltip &&
          "cursor-default focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset",
        className,
        tone.className
      )}
      data-testid="tokens-cell"
      onMouseEnter={onMouseEnter}
      style={tone.style}
      // A tab stop when it explains itself, so the tooltip opens from the keyboard too.
      tabIndex={tooltip ? 0 : undefined}
    >
      {content}
    </td>
  )
  // The whole cell opens the tooltip, above it, so it never covers the neighbouring season.
  return tooltip ? (
    <Tooltip>
      <TooltipTrigger asChild>{td}</TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  ) : (
    td
  )
}

function GuildRow({
  kind,
  slots,
  guild,
  locale,
  hoverCol,
  onHoverCol,
}: {
  kind: TokensKind
  slots: readonly TokensSlot[]
  guild: TokensGuildRow
  locale: string
  hoverCol: HoverColumn
  onHoverCol: (column: HoverColumn) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const cells = kind === "tokens" ? guild.tokens : guild.bombs
  const avg = kind === "tokens" ? guild.avgTokens : guild.avgBombs
  return (
    <tr
      className="group/row bg-muted/40 font-medium"
      data-testid="tokens-guild-row"
    >
      <th
        className={cn(
          "sticky left-0 z-10 border-t-2 bg-muted px-2 py-1.5 text-left",
          LABEL_WIDTH,
          ROW_HOVER_CLASS
        )}
        onMouseEnter={() => {
          onHoverCol(null)
        }}
        scope="row"
      >
        {t("tokens.guildAverage")}
      </th>
      <td
        className={cn(
          "sticky z-10 border-t-2 border-r bg-muted px-2 py-1.5 text-right",
          AVG_LEFT,
          ROW_HOVER_CLASS,
          hoverCol === "avg" && COLUMN_HOVER_CLASS
        )}
        onMouseEnter={() => {
          onHoverCol("avg")
        }}
      >
        {fmtDecimal(avg, 1, locale)}
      </td>
      {slots.map((slot) => {
        if (slot.kind === "pending") {
          return (
            <PendingCell
              className="border-t-2"
              key={slot.season}
              onMouseEnter={() => {
                onHoverCol(null)
              }}
            />
          )
        }
        const value = cells[slot.index] ?? null
        return (
          <td
            className={cn(
              "border-t-2 px-2 py-1.5 text-right",
              value === null && "text-muted-foreground",
              slot.column.live && LIVE_CLASS,
              ROW_HOVER_CLASS,
              hoverCol === slot.season && COLUMN_HOVER_CLASS
            )}
            key={slot.season}
            onMouseEnter={() => {
              onHoverCol(slot.season)
            }}
          >
            {fmtDecimal(value, 1, locale)}
          </td>
        )
      })}
    </tr>
  )
}

/** A row's cell under the placeholder column of a season still loading. */
function PendingCell({
  className = "border-t",
  onMouseEnter,
}: {
  className?: string
  onMouseEnter: () => void
}) {
  return (
    <td
      aria-busy="true"
      className={cn("min-w-14 px-2 py-1.5", className)}
      onMouseEnter={onMouseEnter}
    >
      <Skeleton className="ml-auto h-4 w-6" />
    </td>
  )
}
