import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { rarityIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { guildQueries } from "@/entities/guild"
import {
  fmtHp,
  guildRaidPerformanceQueries,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidFilterRequest,
  GuildRaidReadinessTotals,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"
import { pagePath } from "@/entities/guild-raid/setting"
import { guildRaidStatusQueries } from "@/entities/guild-raid-status"
import { RaidBossPortrait, useRaidBossDisplay } from "@/entities/raid-boss"
import { useRaidPageVisible } from "@/features/guild-raid/access"
import {
  buildGuildRaidStatusView,
  primeState,
  RaidHpBar,
  RaidModifierBar,
  useGuildRaidCatalog,
} from "@/features/guild-raid/status"
import type {
  GuildRaidPrimeView,
  GuildRaidSeasonView,
} from "@/features/guild-raid/status"
import { useNow } from "@/shared/lib"
import { EmptyState, EntityIcon, ErrorAlert, TruncatedText } from "@/shared/ui"

import { clockTime } from "../../model/clock-time"
import { writeView } from "../../model/performance-filters"
import type { PerformanceView } from "../../model/performance-filters"
import { KillChance } from "./kill-chance"

/**
 * The raid's current boss and its two primes (spec: guild-performance-overview), or what to do between seasons. It
 * reads the live raid status, so it ignores the shell's season and filters.
 */
export function CurrentBoss({
  view,
  base,
  totals,
  flags,
  locale,
}: {
  /** The URL's view, for the link to the last season's summary. */
  view: PerformanceView
  /** The guild's bombs now; null while they load and when the caller's level withholds them. */
  totals: GuildRaidReadinessTotals | null
  base: GuildRaidFilterRequest
  flags: RaidAccessFlags
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const nowMs = useNow(60_000)
  const catalog = useGuildRaidCatalog()
  const query = useQuery(guildRaidStatusQueries.current())
  // The newest stored season, for its hit count and the final season between two raids. Its failure only leaves
  // those out.
  const summary = useQuery(
    guildRaidPerformanceQueries.summary("latest", view.filter)
  ).data
  const status = buildGuildRaidStatusView({
    query: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    retry: () => void query.refetch(),
    catalog,
    nowMs,
  })

  if (status.kind === "loading") {
    return (
      <Skeleton
        aria-busy="true"
        aria-label={t("state.loading")}
        className="h-72 w-full"
        role="status"
      />
    )
  }
  if (status.kind === "error") {
    return (
      <ErrorAlert onRetry={status.retry} testId="overview-boss-error">
        {t("overview.boss.failed")}
      </ErrorAlert>
    )
  }
  if (status.kind !== "active") {
    const final =
      status.kind === "noActiveSeason"
        ? summary?.seasons.find((season) => season.final)?.season
        : undefined
    return (
      <EmptyState
        actions={
          final === undefined ? undefined : (
            <FinalSeasonLink base={base} season={final} view={view} />
          )
        }
        testId="overview-no-boss"
        title={t("overview.boss.none")}
      />
    )
  }
  const { season } = status
  const hits =
    flags.seesTotals && summary?.season === season.seasonNumber
      ? summary.totals?.battleHits
      : undefined
  return (
    <BossCard
      totals={totals}
      hits={hits}
      locale={locale}
      nowMs={nowMs}
      season={season}
    />
  )
}

function FinalSeasonLink({
  season,
  view,
  base,
}: {
  season: number
  view: PerformanceView
  base: GuildRaidFilterRequest
}) {
  const { t } = useTranslation("guildPerformance")
  const isVisible = useRaidPageVisible()
  const page = isVisible("leaderboard") ? "leaderboard" : "yourOverview"
  const params = writeView({ ...view, season }, base)
  return (
    <Button asChild variant="outline">
      <Link to={`/guild/raid/${pagePath(page)}?${params}`}>
        {t("overview.boss.finalSummary", { season })}
      </Link>
    </Button>
  )
}

function BossCard({
  season,
  hits,
  totals,
  nowMs,
  locale,
}: {
  season: GuildRaidSeasonView
  totals: GuildRaidReadinessTotals | null
  /** The live season's hits; undefined when the caller's level withholds them. */
  hits: number | undefined
  nowMs: number
  locale: string
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const isMobile = useIsMobile()
  const guild = useQuery(guildQueries.current()).data
  const [left, right] = season.primes
  const rarity = t(`progression:rarities.${season.difficulty}`, {
    defaultValue: season.difficulty,
  })
  const boss = (
    <BossPanel totals={totals} locale={locale} nowMs={nowMs} season={season} />
  )
  return (
    <section
      aria-label={t("guildPerformance:overview.boss.title")}
      className="flex flex-col gap-4 rounded-lg border bg-card p-4 max-md:p-3"
      data-testid="overview-boss"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <EntityIcon alt="" size="icon" src={rarityIcon(season.difficulty)} />
          {t("guildPerformance:damage.raritySet", {
            rarity,
            set: season.setNumber,
          })}
        </h2>
        {guild?.state === "registered" && guild.guild ? (
          <span className="min-w-0 text-sm">
            [{guild.guild.tag}] {guild.guild.name}
          </span>
        ) : null}
        <span className="text-sm text-muted-foreground md:ml-auto">
          {[
            t("guildPerformance:overview.boss.season", {
              season: season.seasonNumber,
            }),
            hits === undefined
              ? null
              : t("guildPerformance:overview.boss.hits", { count: hits }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </header>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {isMobile ? boss : null}
        {left ? (
          <PrimePanel
            totals={totals}
            locale={locale}
            prime={left}
            side="left"
          />
        ) : null}
        {isMobile ? null : (
          <div className="order-first col-span-2 xl:order-0 xl:col-span-1">
            {boss}
          </div>
        )}
        {right ? (
          <PrimePanel
            totals={totals}
            locale={locale}
            prime={right}
            side="right"
          />
        ) : null}
      </div>
    </section>
  )
}

function Panel({
  title,
  testId,
  children,
}: {
  title: string
  testId: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="flex h-full min-w-0 flex-col items-center gap-2 rounded-lg border p-3 text-center"
      data-testid={testId}
    >
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

function BossPanel({
  season,
  totals,
  nowMs,
  locale,
}: {
  totals: GuildRaidReadinessTotals | null
  season: GuildRaidSeasonView
  nowMs: number
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const { boss, lastDefeated } = season
  // Not hit since the last kill: the raid is waiting on the next boss, at full HP.
  const remaining = boss.isUpcoming ? boss.maximumHp : boss.remainingHp
  return (
    <Panel
      testId="overview-boss-panel"
      title={
        boss.isUpcoming ? t("overview.boss.next") : t("overview.boss.title")
      }
    >
      <RaidBossPortrait
        name={boss.name}
        size="portrait-lg"
        src={boss.portraitSrc}
      />
      <span className="text-base font-semibold">{boss.name}</span>
      <RaidHpBar
        label={t("overview.boss.hp", {
          hp: fmtHp(remaining, boss.maximumHp, locale),
        })}
        maximum={boss.maximumHp}
        remaining={remaining}
      />
      <KillChance totals={totals} hp={remaining} locale={locale} />
      {boss.isUpcoming && lastDefeated ? (
        <span className="text-xs text-muted-foreground">
          {t("overview.boss.killedAt", {
            name: lastDefeated.name,
            time: clockTime(lastDefeated.defeatedAtMs, nowMs, locale),
          })}
        </span>
      ) : null}
    </Panel>
  )
}

function PrimePanel({
  prime,
  side,
  totals,
  locale,
}: {
  totals: GuildRaidReadinessTotals | null
  prime: GuildRaidPrimeView
  side: "left" | "right"
  locale: string
}) {
  const { t } = useTranslation("guildPerformance")
  const display = useRaidBossDisplay()
  const name = display.encounterName(prime.unitSetId, prime.encounterIndex)
  const state = primeState(prime.hp)
  const { hp, modifiers } = prime
  return (
    <Panel
      testId={`overview-prime-${side}`}
      title={t(`overview.boss.prime.${side}`)}
    >
      <RaidBossPortrait
        className={cn(state === "killed" && "opacity-50 grayscale")}
        name={name}
        size="portrait-md"
        src={prime.portraitSrc}
      />
      <TruncatedText className="max-w-full text-sm font-semibold">
        {name}
      </TruncatedText>
      <RaidModifierBar
        hp={hp}
        label={
          hp.kind === "known"
            ? t("overview.boss.hp", { hp: fmtHp(hp.remaining, hp.max, locale) })
            : ""
        }
        modifiers={modifiers}
      />
      {hp.kind === "known" ? (
        <KillChance totals={totals} hp={hp.remaining} locale={locale} />
      ) : null}
      {state === "alive" ? null : (
        <span className="text-xs font-medium">
          {t(`overview.boss.state.${state}`)}
        </span>
      )}
    </Panel>
  )
}
