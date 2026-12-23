import { useId } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { guildQueries } from "@/entities/guild"
import { guildRaidPerformanceQueries } from "@/entities/guild-raid/performance"
import { SearchableSelect, ToolbarField } from "@/shared/ui"

import { historyView } from "../../model/history-view"
import type { HistoryLineStyle } from "../../model/history-view"
import { useSeasonlessContext } from "../../model/performance-context"
import { usePageHidden } from "../../model/use-page-hidden"
import { PiInfo } from "../performance/explanations"
import { EmptyFilter, LoadFailure, NoSeasonYet } from "../performance-states"
import { HistoryChart, LineSwatch } from "./history-chart"
import { HistoryTable } from "./history-table"

/**
 * Guild Raid › History (spec: guild-performance-history): PI by season against the guild median, as a chart and a
 * table. It keeps the shell's filters and Performance's player, and ignores the season.
 */
export function HistoryTab() {
  const { t } = useTranslation("guildPerformance")
  const { view: url, setView, base, flags, locale } = useSeasonlessContext()
  const tableId = useId()
  const guild = useQuery(guildQueries.current()).data
  const query = useQuery(guildRaidPerformanceQueries.history(url.filter))
  const { hidden, stuck, retrySettings } = usePageHidden(query.error)

  if (query.isPending || (hidden && !stuck)) return <HistorySkeleton />
  if (query.isError) {
    return (
      <LoadFailure
        retry={() => {
          if (stuck) retrySettings()
          void query.refetch()
        }}
        season={null}
      />
    )
  }
  if (query.data.seasons.length === 0) {
    const registered = guild?.state === "registered" ? guild.guild : null
    return (
      <NoSeasonYet
        guildName={registered ? `[${registered.tag}] ${registered.name}` : ""}
      />
    )
  }
  const view = historyView(query.data, url.player, flags)
  const player = flags.seesOthers ? (
    <ToolbarField
      label={t("performance.toolbar.player")}
      testId="history-player"
    >
      <SearchableSelect<string>
        clearLabel={t("performance.player.back")}
        label={t("performance.toolbar.player")}
        onChange={(id) =>
          id ? setView({ player: id }) : setView({ player: null }, "back")
        }
        options={view.options.map(({ id, label }) => ({ value: id, label }))}
        placeholder={t("performance.toolbar.wholeGuild")}
        searchPlaceholder={t("hitFilters.searchPlaceholder")}
        value={view.player?.id}
      />
    </ToolbarField>
  ) : null

  return (
    <div className="flex flex-col gap-4" data-testid="history-tab">
      {player}
      {view.seasons.some((season) => season.matched) ? (
        <>
          <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 max-md:p-3">
            <header className="flex flex-col gap-1">
              <h2 className="flex items-center gap-1 text-lg font-semibold">
                {t("history.title")}
                <PiInfo testId="history-pi-info" />
              </h2>
              {url.filter.bosses === null ? (
                <p className="text-xs text-muted-foreground">
                  {t("history.automatic")}
                </p>
              ) : null}
            </header>
            <HistoryChart
              locale={locale}
              response={query.data}
              tableId={tableId}
              view={view}
            />
            <Legend lines={view.lines} />
            {flags.seesOwnHits && !flags.seesOthers && !view.player ? (
              <p
                className="text-sm text-muted-foreground"
                data-testid="history-own-missing"
              >
                {t("yourOverview.noHits")}
              </p>
            ) : null}
            {view.seasons.length === 1 ? (
              <p className="text-sm text-muted-foreground">
                {t("history.buildsUp")}
              </p>
            ) : null}
          </section>
          <HistoryTable
            id={tableId}
            locale={locale}
            seesRank={flags.seesOthers}
            view={view}
          />
        </>
      ) : (
        <EmptyFilter reset={() => setView({ filter: base })} />
      )}
    </div>
  )
}

/** The lines in use, the highlighted first and the other members as one entry. */
function Legend({
  lines,
}: {
  lines: readonly { key: string; label: string; style: HistoryLineStyle }[]
}) {
  const { t } = useTranslation("guildPerformance")
  const named = lines
    .filter(({ style }) => style !== "median" && style !== "other")
    .toReversed()
  const entries = [
    ...named,
    ...(lines.some(({ style }) => style === "median")
      ? [
          {
            key: "median",
            label: t("history.median"),
            style: "median" as const,
          },
        ]
      : []),
    ...(lines.some(({ style }) => style === "other")
      ? [{ key: "other", label: t("history.others"), style: "other" as const }]
      : []),
  ]
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      data-testid="history-legend"
    >
      {entries.map(({ key, label, style }) => (
        <li className="flex min-w-0 items-center gap-1.5" key={key}>
          <LineSwatch style={style} />
          <span className="truncate">{label}</span>
        </li>
      ))}
    </ul>
  )
}

function HistorySkeleton() {
  const { t } = useTranslation("guildPerformance")
  return (
    <div
      aria-busy="true"
      aria-label={t("state.loading")}
      className="flex flex-col gap-4"
      data-testid="history-skeleton"
      role="status"
    >
      <Skeleton className="h-80 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
