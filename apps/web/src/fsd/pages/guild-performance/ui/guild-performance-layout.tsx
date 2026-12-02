import { useEffect, useMemo, useRef } from "react"
import { useTranslation } from "react-i18next"
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { cn } from "@workspace/ui/lib/utils"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidPerformanceKeys,
  guildRaidPerformanceQueries,
  raidAccessFlags,
  TeamMinimumPlayersContext,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidFilterRequest,
  GuildRaidPlayerFigures,
  GuildRaidSummary,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"
import {
  firstPageFor,
  guildRaidSettingsQueries,
  hiddenPagesFor,
} from "@/entities/guild-raid/setting"
import { useGuildRaidStatus } from "@/entities/guild-raid-status"
import { apiIssue } from "@/shared/api"
import { formatRelativeTime, useDateLocale, useNow } from "@/shared/lib"
import { PageToolbar, ToolbarField } from "@/shared/ui"
import { PageContainer } from "@/widgets/page-container"

import { TABS } from "../model/performance-context"
import type {
  PerformanceContext,
  PerformanceTab,
} from "../model/performance-context"
import {
  DEFAULT_FILTER,
  parseView,
  writeView,
} from "../model/performance-filters"
import { DEFAULT_PRIVACY } from "../model/privacy"
import type { PerformanceView } from "../model/performance-filters"
import { useGuildPerformanceTutorial } from "./guild-performance.tutorial"
import { AccessNotice } from "./access-notice"
import { FilterSummary } from "./filters/filter-summary"
import { PerformanceFiltersControl } from "./filters/performance-filters-control"
import {
  LoadFailure,
  NoAccess,
  NoBossPicked,
  NoSeasonYet,
  PerformanceSkeleton,
  UnconfirmedBanner,
} from "./performance-states"

const isTab = (value: string | undefined): value is PerformanceTab =>
  TABS.includes(value as PerformanceTab)

/**
 * Guild Raid (spec: guild-performance-shell): each page is a child of the Guild Raid nav group, so the app
 * shell draws its header. The layout adds the page's question, its toolbar (Season, Filters, Player on
 * Damage · freshness and a leaders-only Refresh), the access notice and the filter summary, then the page.
 * The URL holds the view; the layout reads the summary once for every page.
 */
export function GuildPerformanceLayout() {
  const { t } = useTranslation("guildPerformance")
  const locale = useDateLocale()
  const location = useLocation()
  const tab = location.pathname.split("/").filter(Boolean).at(2)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  // The nav links carry no query, so moving to another Guild Raid page keeps the view the last one had.
  // A change on the same page (a reset to the defaults included) is taken as it is.
  const lastView = useRef({
    pathname: location.pathname,
    search: location.search,
  })
  useEffect(() => {
    const previous = lastView.current
    if (
      location.pathname !== previous.pathname &&
      location.search === "" &&
      previous.search !== ""
    ) {
      void navigate(
        { pathname: location.pathname, search: previous.search },
        { replace: true }
      )
      return
    }
    lastView.current = {
      pathname: location.pathname,
      search: location.search,
    }
  }, [location.pathname, location.search, navigate])
  const guildQuery = useQuery(guildQueries.current())
  const guild =
    guildQuery.data?.state === "registered" ? guildQuery.data.guild : null

  // The guild's default filters are what an omitted filter key means; until they load the page waits,
  // so it never shows the API's automatic view first. A failed read falls back to the automatic filter.
  const settingsQuery = useQuery({
    ...guildRaidSettingsQueries.settings(),
    enabled: guild !== null,
  })
  const base: GuildRaidFilterRequest =
    settingsQuery.data?.defaultFilter ?? DEFAULT_FILTER
  const settingsPending = guild !== null && settingsQuery.isPending
  const flags = guild
    ? raidAccessFlags(
        guild.callerRaidAccess,
        settingsQuery.data?.privacy.showNames
      )
    : null

  const parsed = parseView(params, base)
  // Other players are Whole guild only: a player pick below it is dropped.
  const view: PerformanceView =
    flags?.seesOthers === false ? { ...parsed, player: null } : parsed
  const setView = (update: Partial<PerformanceView>) =>
    setParams(writeView({ ...view, ...update }, base), { replace: true })

  const summaryQuery = useQuery({
    ...guildRaidPerformanceQueries.summary(view.season, view.filter),
    enabled: flags !== null && !flags.noAccess && !settingsPending,
  })
  const summary = summaryQuery.data
  useGuildPerformanceTutorial(
    isTab(tab) ? tab : "damage",
    flags,
    guild?.canManageMembers ?? false
  )

  if (guildQuery.isPending || settingsPending) {
    return (
      <PageContainer>
        <PerformanceSkeleton />
      </PageContainer>
    )
  }
  if (guildQuery.isError) {
    return <LoadFailure retry={() => void guildQuery.refetch()} season={null} />
  }
  if (!guild || !flags) return <Navigate replace to="/guild" />
  // `/guild/raid` itself: its index route opens the role's first page.
  if (tab === undefined) return <Outlet />
  if (!isTab(tab)) {
    return (
      <Navigate
        replace
        to={`/guild/raid/damage${params.size > 0 ? `?${params}` : ""}`}
      />
    )
  }
  // A page the guild hides from the caller's role opens the role's first visible page instead.
  if (
    settingsQuery.data &&
    hiddenPagesFor(settingsQuery.data.hiddenPages, guild.callerRole).includes(
      tab
    )
  ) {
    const page = firstPageFor(settingsQuery.data, guild.callerRole)
    return (
      <Navigate
        replace
        to={
          page === null
            ? "/guild/members"
            : `/guild/raid/${page}${params.size > 0 ? `?${params}` : ""}`
        }
      />
    )
  }

  const notFound =
    apiIssue(summaryQuery.error, "guildRaidSeasonNotFound") !== null
  let body
  if (flags.noAccess) {
    body = <NoAccess />
  } else if (summaryQuery.isPending) {
    body = <PerformanceSkeleton />
  } else if (notFound && view.season === "latest") {
    body = <NoSeasonYet guildName={`[${guild.tag}] ${guild.name}`} />
  } else if (summaryQuery.isError || !summary) {
    body = (
      <LoadFailure
        retry={() => void summaryQuery.refetch()}
        season={view.season === "latest" ? null : view.season}
      />
    )
  } else if (view.filter.bosses !== null && view.filter.bosses.length === 0) {
    body = (
      <NoBossPicked
        reset={() =>
          setView({ filter: { ...view.filter, bosses: base.bosses } })
        }
      />
    )
  } else {
    const context: PerformanceContext = {
      view,
      setView,
      summary,
      flags,
      locale,
    }
    body = (
      <>
        {flags.isUnconfirmed ? <UnconfirmedBanner /> : null}
        <Outlet context={context} />
      </>
    )
  }

  return (
    <PageContainer className="gap-4" data-testid="guild-performance">
      <p className="text-sm text-muted-foreground">
        {t(`tabs.${tab}.question`)}
      </p>
      <PerformanceToolbar
        base={base}
        canRefresh={guild.canManageMembers}
        flags={flags}
        setView={setView}
        summary={summary}
        tab={tab}
        view={view}
      />
      <AccessNotice
        flags={flags}
        isLeader={guild.canManageMembers}
        privacy={settingsQuery.data?.privacy ?? DEFAULT_PRIVACY}
      />
      {summary && !flags.noAccess ? (
        <FilterSummary
          appliedBosses={summary.filter.bosses}
          base={base}
          filter={view.filter}
          onChange={(filter) => setView({ filter })}
        />
      ) : null}
      <TeamMinimumPlayersContext
        value={
          settingsQuery.data?.privacy.teamMinimumPlayers ??
          DEFAULT_PRIVACY.teamMinimumPlayers
        }
      >
        {body}
      </TeamMinimumPlayersContext>
    </PageContainer>
  )
}

function PerformanceToolbar({
  base,
  tab,
  view,
  setView,
  summary,
  flags,
  canRefresh,
}: {
  base: GuildRaidFilterRequest
  tab: PerformanceTab
  view: PerformanceView
  setView: (update: Partial<PerformanceView>) => void
  summary: GuildRaidSummary | undefined
  flags: RaidAccessFlags
  canRefresh: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const queryClient = useQueryClient()
  const raidStatus = useGuildRaidStatus()
  const locale = useDateLocale()
  const nowMs = useNow(60_000)
  const observed =
    raidStatus.query.data?.kind === "observed"
      ? raidStatus.query.data.status.observedAt
      : null
  const lastObserved = useRef(observed)
  useEffect(() => {
    // A refresh stored new hits: read the performance figures again.
    if (observed && lastObserved.current && observed !== lastObserved.current) {
      void queryClient.invalidateQueries({
        queryKey: guildRaidPerformanceKeys.all,
      })
    }
    lastObserved.current = observed
  }, [observed, queryClient])

  const seasonValue = summary ? String(summary.season) : undefined
  const updated = observed
    ? formatRelativeTime(Date.parse(observed), locale, nowMs)
    : null

  return (
    <PageToolbar
      actions={
        <span className="flex items-center gap-2">
          {updated ? (
            <span
              className="text-sm text-muted-foreground"
              data-testid="gp-freshness"
            >
              {t("toolbar.updated", { time: updated })}
            </span>
          ) : null}
          {canRefresh ? (
            <IconButton
              data-testid="gp-refresh"
              disabled={raidStatus.isRefreshing}
              label={t("toolbar.refresh")}
              onClick={raidStatus.refresh}
              variant="outline"
            >
              <RefreshCw
                className={cn(raidStatus.isRefreshing && "animate-spin")}
              />
            </IconButton>
          ) : null}
        </span>
      }
      find={
        <>
          <ToolbarField label={t("toolbar.season")} testId="gp-season">
            <Select
              disabled={!summary}
              onValueChange={(value) =>
                setView({
                  season:
                    Number(value) === summary?.seasons[0]?.season
                      ? "latest"
                      : Number(value),
                  encounter: null,
                })
              }
              value={seasonValue}
            >
              <SelectTrigger aria-label={t("toolbar.season")}>
                <SelectValue placeholder={t("toolbar.seasonLoading")} />
              </SelectTrigger>
              <SelectContent position="popper">
                {(summary?.seasons ?? []).map((season) => (
                  <SelectItem key={season.season} value={String(season.season)}>
                    {t(
                      season.final
                        ? "toolbar.seasonFinal"
                        : "toolbar.seasonLive",
                      {
                        season: season.season,
                      }
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ToolbarField>
          {summary && !flags.noAccess ? (
            <PerformanceFiltersControl
              appliedBosses={summary.filter.bosses}
              base={base}
              available={summary.availableBosses}
              filter={view.filter}
              onChange={(filter) => setView({ filter })}
            />
          ) : null}
          {tab === "damage" && summary ? (
            <PlayerField
              flags={flags}
              players={summary.players ?? []}
              setView={setView}
              value={view.player}
            />
          ) : null}
        </>
      }
      label={t("toolbar.label")}
      testId="gp-toolbar"
    />
  )
}

function PlayerField({
  flags,
  players,
  value,
  setView,
}: {
  flags: RaidAccessFlags
  players: readonly GuildRaidPlayerFigures[]
  value: string | null
  setView: (update: Partial<PerformanceView>) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const sorted = useMemo(
    () =>
      players.toSorted((a, b) =>
        (a.player.label ?? "").localeCompare(b.player.label ?? "")
      ),
    [players]
  )
  if (!flags.seesOthers) {
    const me = players.find((row) => row.player.isCaller)?.player.label
    return (
      <ToolbarField label={t("toolbar.player")} testId="gp-player">
        <span className="inline-flex items-center gap-1 rounded-md border border-dashed px-2 py-1 text-sm text-muted-foreground">
          {me ? t("toolbar.playerYou", { label: me }) : t("chips.you")}
        </span>
      </ToolbarField>
    )
  }
  return (
    <ToolbarField label={t("toolbar.player")} testId="gp-player">
      <Select
        onValueChange={(next) =>
          setView({ player: next === "all" ? null : next })
        }
        value={value ?? "all"}
      >
        <SelectTrigger aria-label={t("toolbar.player")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="all">{t("toolbar.wholeGuild")}</SelectItem>
          {sorted.map((row) => (
            <SelectItem key={row.player.playerId} value={row.player.playerId}>
              {row.player.label ?? row.player.playerId}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ToolbarField>
  )
}
