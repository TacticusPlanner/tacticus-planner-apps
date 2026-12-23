import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type { RaidAccessFlags } from "@/entities/guild-raid/performance"
import { EmptyState } from "@/shared/ui"

import { readinessRow, readinessTiles } from "../../model/readiness-view"
import type { ReadinessRowView } from "../../model/readiness-view"
import { useRaidComps } from "../../model/use-raid-comps"
import { ReadinessAsOf } from "./readiness-as-of"
import type { LiveReadiness } from "./readiness-as-of"
import { ReadinessList } from "./readiness-list"
import { ReadinessShareLink } from "./readiness-share-link"
import { ReadinessTable } from "./readiness-table"
import { ReadinessTiles } from "./readiness-tiles"

/** The rows before "Show N more players". */
const FIRST_ROWS = 10

/**
 * The readiness estimate as tiles and roster, for the Overview (spec: guild-performance-readiness).
 * Totals show where the caller's level has them, and the roster holds the rows the API sent: every player at Whole
 * guild, the caller's own below it, none while the account waits for confirmation.
 */
export function ReadinessBody({
  live,
  flags,
  locale,
  comps,
  rowFilter,
  noMatch,
}: {
  live: LiveReadiness
  flags: RaidAccessFlags
  locale: string
  /** Controls above the roster, given its rows. */
  comps: ((rows: readonly ReadinessRowView[]) => ReactNode) | null
  /** Narrows the roster; the tiles keep counting everyone. */
  rowFilter?: (row: ReadinessRowView) => boolean
  /** Shown when `rowFilter` leaves no row. */
  noMatch: ReactNode
}) {
  const { t } = useTranslation("guildPerformance")
  const isMobile = useIsMobile()
  const { comp } = useRaidComps()
  const rows = live.rows.map(readinessRow)
  const shown = rowFilter ? rows.filter(rowFilter) : rows
  const list = {
    rows: shown,
    nowMs: live.nowMs,
    locale,
    comp,
    firstRows: FIRST_ROWS,
  }

  return (
    <>
      {live.totals ? (
        <ReadinessTiles
          locale={locale}
          tiles={readinessTiles(live.totals, rows, flags.seesOthers)}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <ReadinessAsOf live={live} locale={locale} />
        <ReadinessShareLink live={live} />
      </div>
      {rows.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 max-md:border-0 max-md:bg-transparent max-md:p-0">
          <h2 className="text-lg font-semibold">{t("readiness.title")}</h2>
          {comps?.(rows)}
          {shown.length === 0 ? (
            noMatch
          ) : isMobile ? (
            <ReadinessList {...list} />
          ) : (
            <ReadinessTable {...list} />
          )}
        </section>
      ) : live.totals === null ? (
        <EmptyState testId="readiness-no-row" title={t("readiness.noRow")} />
      ) : null}
    </>
  )
}

export function ReadinessSkeleton() {
  const { t } = useTranslation("guildPerformance")
  return (
    <div
      aria-busy="true"
      aria-label={t("state.loading")}
      className="flex flex-col gap-4"
      data-testid="readiness-skeleton"
      role="status"
    >
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton className="h-28 w-full" key={index} />
        ))}
      </div>
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-80 w-full" />
    </div>
  )
}
