import { useTranslation } from "react-i18next"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandTextClass,
  fmtDecimal,
  fmtFull,
  fmtSignedDecimal,
  StatusChip,
} from "@/entities/guild-raid/performance"

import type { HistoryView } from "../../model/history-view"

/** The seasons newest first: the highlighted player's figures, or the guild median and its change. */
export function HistoryTable({
  view,
  id,
  locale,
  seesRank,
}: {
  view: HistoryView
  id: string
  locale: string
  seesRank: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const { player } = view
  const showRank = seesRank && player !== null
  return (
    <section
      className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 max-md:p-3"
      data-testid="history-table"
    >
      <h2 className="text-lg font-semibold" id={`${id}-title`}>
        {player === null
          ? t("history.table.medianTitle")
          : t("history.table.playerTitle", { name: player.label })}
      </h2>
      <Table aria-labelledby={`${id}-title`} className="text-sm" id={id}>
        <TableHeader>
          <TableRow className="text-xs hover:bg-transparent">
            <TableHead scope="col">{t("history.table.season")}</TableHead>
            <TableHead className="text-right" scope="col">
              {player === null ? t("history.median") : t("history.table.pi")}
            </TableHead>
            <TableHead className="text-right" scope="col">
              {t("history.table.change")}
            </TableHead>
            {player === null ? null : (
              <TableHead className="text-right" scope="col">
                {t("history.table.hits")}
              </TableHead>
            )}
            {showRank ? (
              <TableHead className="text-right" scope="col">
                {t("history.table.rank")}
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {view.table.map((row) => (
            <TableRow data-testid="history-row" key={row.season}>
              <TableHead className="text-foreground" scope="row">
                <span className="flex items-center gap-1.5">
                  {row.season}
                  {row.live ? <StatusChip kind="live" /> : null}
                </span>
              </TableHead>
              {row.matched ? (
                <>
                  <TableCell
                    className={cn(
                      "text-right font-semibold tabular-nums",
                      row.pi !== null && bandTextClass[band(row.pi)]
                    )}
                  >
                    {fmtDecimal(row.pi, 2, locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtSignedDecimal(row.change, locale)}
                  </TableCell>
                  {player === null ? null : (
                    <TableCell className="text-right tabular-nums">
                      {fmtFull(row.pi === null ? null : row.hits, locale)}
                    </TableCell>
                  )}
                  {showRank ? (
                    <TableCell className="text-right tabular-nums">
                      {row.rank === null || row.ranked === null
                        ? "—"
                        : t("history.rank", {
                            count: row.rank,
                            ordinal: true,
                            total: row.ranked,
                          })}
                    </TableCell>
                  ) : null}
                </>
              ) : (
                <TableCell
                  className="text-right whitespace-normal text-muted-foreground"
                  colSpan={player === null ? 2 : showRank ? 4 : 3}
                >
                  {t("history.noMatch")}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
