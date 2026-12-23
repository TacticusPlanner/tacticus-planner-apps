import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandTextClass,
  fmtDecimal,
  fmtSignedDecimal,
  guildRaidPerformanceQueries,
} from "@/entities/guild-raid/performance"
import { pagePath } from "@/entities/guild-raid/setting"
import type { BuiltGuildRaidPage } from "@/entities/guild-raid/setting"
import { useRaidPageVisible } from "@/features/guild-raid/access"
import { useNumberFormat } from "@/shared/lib"
import { ErrorAlert } from "@/shared/ui"

import type { SeasonlessContext } from "../../model/performance-context"
import { readinessRow, readinessTiles } from "../../model/readiness-view"
import { piTrend, tokensSummary } from "../../model/right-now-view"
import { useReadiness } from "../../model/use-readiness"
import type { Readiness } from "../../model/use-readiness"
import { useCountdownText } from "../../model/use-countdown-text"
import { ReadinessAsOf } from "../readiness/readiness-as-of"
import { BombIcon, TokenPips } from "../readiness/readiness-parts"
import { ReadinessShareLink } from "../readiness/readiness-share-link"
import { ReadinessTiles } from "../readiness/readiness-tiles"

/**
 * Right now (spec: guild-performance-your-overview): the caller's tokens, their spending this season and their PI
 * trend, each a link to its page. Spending and trend show only while their page is visible to the caller. Whoever
 * doesn't see the Overview gets the guild's totals here. It ignores the shell's season, so the layout shows it for a
 * season without figures too.
 */
export function RightNow({
  view,
  locale,
  flags,
}: Pick<SeasonlessContext, "view" | "locale" | "flags">) {
  const { t } = useTranslation("guildPerformance")
  const isVisible = useRaidPageVisible()
  const readiness = useReadiness(flags)
  // An empty boss pick has nothing to compare.
  const seesTrend = isVisible("history") && view.filter.bosses?.length !== 0
  // Read here, as a caller without any PI has no trend card, and maybe no section.
  const history = useQuery({
    ...guildRaidPerformanceQueries.history(view.filter),
    enabled: seesTrend && !flags.isUnconfirmed,
  })
  const trend = history.data ? piTrend(history.data) : null
  const showsTrend = seesTrend && (!history.isSuccess || trend !== null)
  const guildNow =
    flags.seesTotals && !isVisible("overview") ? (
      <GuildNow locale={locale} readiness={readiness} />
    ) : null
  if (flags.isUnconfirmed) return guildNow

  return (
    <>
      <section
        aria-label={t("rightNow.title")}
        className="flex flex-col gap-2"
        data-testid="your-right-now"
      >
        <h2 className="text-lg font-semibold">{t("rightNow.title")}</h2>
        <div className="grid grid-cols-2 gap-3 md:auto-cols-fr md:grid-flow-col md:grid-cols-none">
          <ReadyCard
            locale={locale}
            page={isVisible("overview") ? "overview" : null}
            readiness={readiness}
          />
          {isVisible("tokens") ? <TokensCard locale={locale} /> : null}
          {showsTrend ? (
            <Card
              failed={history.isError}
              loading={history.isPending}
              name="history"
              page="history"
              retry={() => void history.refetch()}
              title={t("rightNow.trend.title")}
            >
              {trend ? (
                <>
                  <span
                    className={cn(
                      "text-2xl font-semibold tabular-nums",
                      bandTextClass[band(trend.pi)]
                    )}
                  >
                    {fmtDecimal(trend.pi, 2, locale)}
                  </span>
                  {trend.change ? (
                    <span className="text-xs text-muted-foreground">
                      {trend.change.since === null
                        ? t("rightNow.trend.sinceLast", {
                            change: fmtSignedDecimal(
                              trend.change.value,
                              locale
                            ),
                          })
                        : t("rightNow.trend.sinceSeason", {
                            change: fmtSignedDecimal(
                              trend.change.value,
                              locale
                            ),
                            season: trend.change.since,
                          })}
                    </span>
                  ) : null}
                </>
              ) : null}
            </Card>
          ) : null}
        </div>
      </section>
      {guildNow}
    </>
  )
}

/** The guild's totals, for a role that doesn't see them on the Overview. */
function GuildNow({
  locale,
  readiness,
}: {
  locale: string
  readiness: Readiness
}) {
  const { t } = useTranslation("guildPerformance")
  const live = readiness.status === "ready" ? readiness.live : null
  if (live && !live.totals) return null
  return (
    <section
      aria-label={t("rightNow.guild")}
      className="flex flex-col gap-2"
      data-testid="your-guild-now"
    >
      <h2 className="text-lg font-semibold">{t("rightNow.guild")}</h2>
      {live?.totals ? (
        <>
          <ReadinessTiles
            locale={locale}
            tiles={readinessTiles(live.totals, [], false)}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <ReadinessAsOf live={live} locale={locale} />
            <ReadinessShareLink live={live} />
          </div>
        </>
      ) : readiness.status === "failed" ? (
        <ErrorAlert onRetry={readiness.retry}>
          {t("rightNow.failed")}
        </ErrorAlert>
      ) : (
        <Skeleton
          aria-label={t("state.loading")}
          className="h-28 w-full"
          role="status"
        />
      )}
    </section>
  )
}

function ReadyCard({
  locale,
  page,
  readiness,
}: {
  locale: string
  /** The page with everyone's readiness, or null when the caller doesn't see it. */
  page: "overview" | null
  readiness: Readiness
}) {
  const { t } = useTranslation("guildPerformance")
  const live = readiness.status === "ready" ? readiness.live : null
  const own = live?.rows.find((row) => row.player.isCaller)
  const { tokens, bomb } = own
    ? readinessRow(own)
    : { tokens: null, bomb: null }
  const countdown = useCountdownText(live?.nowMs ?? 0, locale)
  return (
    <Card
      className="max-md:col-span-2"
      failed={readiness.status === "failed"}
      loading={readiness.status === "loading"}
      name="readiness"
      page={page}
      retry={() => {
        if (readiness.status === "failed") readiness.retry()
      }}
      title={t("rightNow.ready.title")}
    >
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {tokens ? (
          <>
            <TokenPips tokens={tokens} />
            <span className="tabular-nums">{countdown(tokens.next)}</span>
          </>
        ) : (
          <span className="text-muted-foreground">
            {t("rightNow.ready.sync")}
          </span>
        )}
        {bomb ? (
          <span className="flex items-center gap-1.5 tabular-nums">
            <BombIcon ready={bomb.ready} />
            <span className="sr-only">{t("readiness.columns.bomb")}</span>
            {bomb.ready ? t("readiness.bombReady") : countdown(bomb.next)}
          </span>
        ) : null}
      </span>
    </Card>
  )
}

function TokensCard({ locale }: { locale: string }) {
  const { t } = useTranslation("guildPerformance")
  const query = useQuery(guildRaidPerformanceQueries.tokens())
  const format = useNumberFormat()
  const count = (value: number | null) =>
    value === null ? "—" : format.format(value)
  const summary = query.data ? tokensSummary(query.data) : null
  return (
    <Card
      failed={query.isError}
      loading={query.isPending}
      name="tokens"
      page="tokens"
      retry={() => void query.refetch()}
      title={
        summary && !summary.live
          ? t("rightNow.tokens.titleSeason", { season: summary.season })
          : t("rightNow.tokens.title")
      }
    >
      {summary ? (
        <>
          <span className="text-lg font-semibold tabular-nums">
            {summary.live
              ? t("rightNow.tokens.soFar", {
                  spent: count(summary.spent),
                  max: count(summary.of),
                })
              : t("rightNow.tokens.final", {
                  spent: count(summary.spent),
                  max: count(summary.of),
                })}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("rightNow.tokens.compare", {
              last: count(summary.last),
              average: fmtDecimal(summary.average, 1, locale),
            })}
          </span>
        </>
      ) : (
        <span className="text-sm text-muted-foreground">
          {t("rightNow.tokens.none")}
        </span>
      )}
    </Card>
  )
}

/** One card: a link to its page, if it has one, once it has figures, else its own loading or error with Retry. */
function Card({
  title,
  name,
  page,
  loading,
  failed,
  retry,
  className,
  children,
}: {
  title: string
  name: string
  page: BuiltGuildRaidPage | null
  loading: boolean
  failed: boolean
  retry: () => void
  className?: string
  children: ReactNode
}) {
  const { t } = useTranslation("guildPerformance")
  const isLink = page !== null && !loading && !failed
  return (
    <article
      className={cn(
        "relative flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-4 max-md:p-3",
        isLink && "interactive-surface",
        className
      )}
      data-testid={`right-now-${name}`}
    >
      <h3 className="text-xs text-muted-foreground">
        {!isLink ? (
          title
        ) : (
          <Link
            className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            to={`/guild/raid/${pagePath(page)}`}
          >
            {title}
          </Link>
        )}
      </h3>
      {loading ? (
        <Skeleton
          aria-label={t("state.loading")}
          className="h-12 w-full"
          role="status"
        />
      ) : failed ? (
        <ErrorAlert onRetry={retry}>{t("rightNow.failed")}</ErrorAlert>
      ) : (
        children
      )}
    </article>
  )
}
