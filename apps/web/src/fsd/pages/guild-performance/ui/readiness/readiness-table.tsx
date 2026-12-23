import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"

import { StatusChip } from "@/entities/guild-raid/performance"
import { formatRelativeTime } from "@/shared/lib"
import { HintTrigger } from "@/shared/ui"

import {
  burnedText,
  nextReadinessSort,
  READINESS_COLUMNS,
  sortReadiness,
} from "../../model/readiness-view"
import type {
  ReadinessColumn,
  ReadinessRowView,
  ReadinessSort,
} from "../../model/readiness-view"
import type { RaidComp } from "../../model/use-raid-comps"
import { BombIcon, CompIcons, NoFigures, TokenPips } from "./readiness-parts"
import { ShowMore } from "./show-more"
import { useCountdownText } from "../../model/use-countdown-text"

/** "Who can attack" on desktop: capped players first, every column but Teams sortable. */
export function ReadinessTable({
  rows,
  nowMs,
  locale,
  comp,
  firstRows,
}: {
  rows: readonly ReadinessRowView[]
  /** The estimate's now, not the device's. */
  nowMs: number
  locale: string
  comp: (id: string) => RaidComp
  /** The rows before "Show N more players"; every row without it. */
  firstRows: number
}) {
  const { t } = useTranslation("guildPerformance")
  const [sort, setSort] = useState<ReadinessSort>(null)
  const [showAll, setShowAll] = useState(false)
  const sorted = sortReadiness(rows, sort)
  const shown = showAll ? sorted : sorted.slice(0, firstRows)

  return (
    <div className="flex flex-col gap-2" data-testid="readiness-table">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="text-xs hover:bg-transparent">
            {READINESS_COLUMNS.map((column) => (
              <SortHeader
                column={column}
                key={column}
                onSort={() => setSort(nextReadinessSort(sort, column))}
                sort={sort}
              />
            ))}
            <TableHead scope="col">{t("readiness.columns.teams")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((row) => (
            <PlayerRow
              comp={comp}
              key={row.key}
              locale={locale}
              nowMs={nowMs}
              row={row}
            />
          ))}
        </TableBody>
      </Table>
      <ShowMore
        hidden={sorted.length - shown.length}
        onShow={() => setShowAll(true)}
      />
    </div>
  )
}

function SortHeader({
  column,
  sort,
  onSort,
}: {
  column: ReadinessColumn
  sort: ReadinessSort
  onSort: () => void
}) {
  const { t } = useTranslation("guildPerformance")
  const active = sort?.by === column ? sort.direction : null
  return (
    <TableHead
      aria-sort={
        active === "asc"
          ? "ascending"
          : active === "desc"
            ? "descending"
            : "none"
      }
      scope="col"
    >
      <Pressable
        className="inline-flex items-center gap-1 font-medium whitespace-nowrap hover:text-foreground"
        onClick={onSort}
      >
        {t(`readiness.columns.${column}`)}
        {active === "desc" ? (
          <ArrowDown aria-hidden className="size-icon-sm" />
        ) : active === "asc" ? (
          <ArrowUp aria-hidden className="size-icon-sm" />
        ) : null}
      </Pressable>
    </TableHead>
  )
}

function PlayerRow({
  row,
  nowMs,
  locale,
  comp,
}: {
  row: ReadinessRowView
  nowMs: number
  locale: string
  comp: (id: string) => RaidComp
}) {
  const { t } = useTranslation("guildPerformance")
  const countdown = useCountdownText(nowMs, locale)
  const { tokens, bomb } = row
  const name = row.player.label ?? ""
  const synced = formatRelativeTime(row.syncedAtMs, locale, nowMs)
  const syncedText = synced
    ? t("readiness.synced", { time: synced })
    : tokens
      ? t("readiness.fromHits")
      : null
  return (
    <TableRow
      className={cn(
        tokens?.capped
          ? "bg-destructive/10"
          : row.player.isCaller && "bg-primary/5"
      )}
      data-capped={tokens?.capped || undefined}
      data-testid="readiness-row"
    >
      <TableHead className="font-normal text-foreground" scope="row">
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              "flex min-w-0 items-center gap-1.5",
              row.player.isCaller && "font-medium"
            )}
          >
            {syncedText ? (
              <HintTrigger hint={syncedText} label={`${name}, ${syncedText}`}>
                {name}
              </HintTrigger>
            ) : (
              name
            )}
            {row.player.isCaller ? <StatusChip kind="you" /> : null}
          </span>
          {row.onlyYouSee ? (
            <span className="text-xs text-muted-foreground">
              {t("readiness.onlyYou")}
            </span>
          ) : null}
        </span>
      </TableHead>
      {tokens ? (
        <>
          <TableCell>
            <TokenPips tokens={tokens} />
          </TableCell>
          <TableCell className="whitespace-nowrap tabular-nums">
            {countdown(tokens.next)}
          </TableCell>
          <TableCell className="whitespace-nowrap tabular-nums">
            {row.burned ? burnedText(row.burned, locale, 1) : "—"}
          </TableCell>
        </>
      ) : (
        <TableCell colSpan={5}>
          <NoFigures state={row.state} />
        </TableCell>
      )}
      {bomb ? (
        <>
          <TableCell>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <BombIcon ready={bomb.ready} />
              {bomb.ready
                ? t("readiness.bombReady")
                : t("readiness.bombNotReady")}
            </span>
          </TableCell>
          <TableCell className="whitespace-nowrap tabular-nums">
            {bomb.ready ? "—" : countdown(bomb.next)}
          </TableCell>
        </>
      ) : tokens ? (
        <TableCell className="text-muted-foreground" colSpan={2}>
          —
        </TableCell>
      ) : null}
      <TableCell>
        <CompIcons comp={comp} ids={row.compIds} />
      </TableCell>
    </TableRow>
  )
}
