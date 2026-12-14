import { useEffect, useEffectEvent, useRef, useState } from "react"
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
import { Spinner } from "@workspace/ui/components/spinner"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { toast } from "@workspace/ui/lib/toast"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidPerformanceKeys,
  guildRaidPerformanceQueries,
  raidAccessFlags,
  SEASON_NOT_FOUND,
  TeamMinimumPlayersContext,
  useLoadGuildRaidSeason,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidFilterRequest,
  GuildRaidSummary,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"
import {
  firstPageFor,
  guildRaidSettingsQueries,
  hiddenPagesFor,
  isSeasonlessPage,
  pageOfPath,
  pagePath,
} from "@/entities/guild-raid/setting"
import { useGuildRaidStatus } from "@/entities/guild-raid-status"
import { apiIssue } from "@/shared/api"
import {
  formatRelativeTime,
  useDateLocale,
  useNow,
  useStoredFlag,
} from "@/shared/lib"
import { FiltersButton, PageToolbar, ToolbarField } from "@/shared/ui"
import { PageContainer } from "@/widgets/page-container"

import type {
  PerformanceContext,
  PerformanceTab,
} from "../model/performance-context"
import {
  ExcludePlayersField,
  PerformanceControls,
} from "./performance/performance-controls"
import {
  changedFilterCount,
  DEFAULT_FILTER,
  forLevel,
  parseView,
  writeView,
} from "../model/performance-filters"
import { HIGHLIGHT_ME, HighlightMeContext } from "../model/highlight-me"
import { DEFAULT_PRIVACY } from "../model/privacy"
import { seasonStatuses } from "../model/season-status"
import type { SeasonStatus } from "../model/season-status"
import type { PerformanceView } from "../model/performance-filters"
import { useGuildPerformanceTutorial } from "./guild-performance.tutorial"
import { AccessNotice } from "./access-notice"
import { FilterSummary } from "./filters/filter-summary"
import { PerformanceFiltersControl } from "./filters/performance-filters-control"
import { PerformanceSettings } from "./performance-settings"
import {
  LoadFailure,
  NoAccess,
  NoBossPicked,
  NoHitsInSeason,
  NoSeasonYet,
  PerformanceSkeleton,
  UnconfirmedBanner,
} from "./performance-states"

const SEASON_LABEL_KEYS = {
  live: "toolbar.seasonLive",
  ended: "toolbar.seasonEnded",
  final: "toolbar.seasonFinal",
  summary: "toolbar.seasonSummary",
  notLoaded: "toolbar.seasonNotLoaded",
} as const satisfies Record<SeasonStatus, string>

/**
 * Guild Raid (spec: guild-performance-shell): each page is a child of the Guild Raid nav group, so the app
 * shell draws its header. The layout adds the page's question, its toolbar (Season, Filters, Player on
 * Damage · freshness and a leaders-only Refresh), the access notice and the filter summary, then the page.
 * The URL holds the view; the layout reads the summary once for every page.
 */
const OPENED_PLAYER = "performanceOpenedPlayer"

const isOpenedPlayer = (state: unknown) =>
  typeof state === "object" && state !== null && OPENED_PLAYER in state

export function GuildPerformanceLayout() {
  const { t } = useTranslation("guildPerformance")
  const locale = useDateLocale()
  const location = useLocation()
  const segment = location.pathname.split("/").filter(Boolean).at(2)
  const tab = pageOfPath(segment)
  // Tokens reads every season and no filter: the toolbar greys them out and the URL keeps them untouched.
  const seasonless = isSeasonlessPage(tab)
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
  const [highlightMe, setHighlight] = useStoredFlag(HIGHLIGHT_ME, true)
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

  const view: PerformanceView = forLevel(
    parseView(params, base),
    flags?.seesOthers ?? false
  )
  // Opening a player from Whole guild is a page of its own in the history, so the browser's Back returns
  // to Whole guild, and so does "Back to whole guild" (by going back). Every other change, a switch to
  // another player included, replaces the entry and keeps that mark; one that closes the player along
  // the way (excluding them, or a filter they leave) replaces it with Whole guild and drops the mark.
  const openedPlayer = isOpenedPlayer(location.state)
  // Where Whole guild was scrolled when a player opened, restored when it shows again.
  const wholeGuildScroll = useRef<number | null>(null)
  const shownPlayer = useRef(view.player)
  useEffect(() => {
    const was = shownPlayer.current
    shownPlayer.current = view.player
    const scroll = wholeGuildScroll.current
    if (was !== null && view.player === null && scroll !== null) {
      wholeGuildScroll.current = null
      requestAnimationFrame(() => window.scrollTo({ top: scroll }))
    }
  }, [view.player])
  const setView = (update: Partial<PerformanceView>, how?: "back") => {
    const next = writeView({ ...view, ...update }, base)
    const closes = update.player === null && view.player !== null
    if (closes && how === "back" && openedPlayer) {
      void navigate(-1)
      return
    }
    if (update.player != null && view.player === null) {
      wholeGuildScroll.current = window.scrollY
      setParams(next, { state: { [OPENED_PLAYER]: true } })
      return
    }
    // Any change but a switch of player drops the mark, so "Back to whole guild" then replaces the entry
    // with Whole guild and keeps the change, rather than going back to the entry from before it.
    const playerOnly = Object.keys(update).every((key) => key === "player")
    setParams(next, {
      replace: true,
      state: closes || !playerOnly ? null : (location.state as unknown),
    })
  }
  // A shared link's Performance player and exclusions are Whole guild only: they leave the URL below it.
  const dropsOthers =
    !seasonless &&
    flags !== null &&
    !flags.seesOthers &&
    (params.has("pp") || params.has("px"))
  useEffect(() => {
    if (dropsOthers) setParams(writeView(view, base), { replace: true })
  }, [dropsOthers, view, base, setParams])

  const summaryQuery = useQuery({
    ...guildRaidPerformanceQueries.summary(view.season, view.filter),
    enabled: flags !== null && !flags.noAccess && !settingsPending,
  })
  const summary = summaryQuery.data
  const notFound = apiIssue(summaryQuery.error, SEASON_NOT_FOUND) !== null
  // A URL season the guild hasn't stored: the newest season's list says whether it can be loaded.
  const listQuery = useQuery({
    ...guildRaidPerformanceQueries.summary("latest", view.filter),
    enabled: notFound && view.season !== "latest",
  })
  const seasons = summary?.seasons ?? listQuery.data?.seasons

  // Loading a not-loaded season (spec: guild-performance-shell, "A not-loaded season loads when chosen"). The
  // URL keeps the season shown until the load succeeds; a season Tacticus no longer serves leaves the list.
  const queryClient = useQueryClient()
  const loadSeason = useLoadGuildRaidSeason()
  // A season chosen in the switcher; a linked one is derived below, from the URL.
  const [chosenSeason, setChosenSeason] = useState<number | null>(null)
  // The view and its setter as of the latest render: a load settles after the caller may have changed a filter, and
  // its outcome must apply on top of that change rather than restore the view the load started from.
  const latest = useRef({ view, setView })
  useEffect(() => {
    latest.current = { view, setView }
  })
  // Sends the load; `settled` runs once it has an outcome the page acts on (success or not found).
  const sendLoad = (season: number, settled?: () => void) => {
    loadSeason.mutate(season, {
      onSuccess: () => {
        settled?.()
        latest.current.setView({ season })
      },
      onError: (error) => {
        if (apiIssue(error, SEASON_NOT_FOUND) === null) return
        settled?.()
        toast.info(t("state.seasonUnavailable", { season }))
        void queryClient.invalidateQueries({
          queryKey: guildRaidPerformanceKeys.all,
        })
        // A link to it has no previous season to stay on: open the newest.
        if (latest.current.view.season === season) {
          latest.current.setView({ season: "latest" })
        }
      },
    })
  }
  const startLoad = (season: number) => {
    setChosenSeason(season)
    sendLoad(season, () => setChosenSeason(null))
  }
  const pickSeason = (season: number) => {
    if (seasons?.some((s) => s.season === season && s.detail === "NotLoaded")) {
      startLoad(season)
      return
    }
    setChosenSeason(null)
    loadSeason.reset()
    setView({ season: season === seasons?.[0]?.season ? "latest" : season })
  }
  const linkedNotLoaded =
    typeof view.season === "number" &&
    seasons?.some((s) => s.season === view.season && s.detail === "NotLoaded")
      ? view.season
      : null
  const linkLoaded = useRef<number | null>(null)
  // `sendLoad` is recreated each render: an effect event reads the latest without re-running the effect.
  const loadLinked = useEffectEvent((season: number) => sendLoad(season))
  useEffect(() => {
    // The ref makes this run once per linked season.
    if (linkedNotLoaded === null || linkLoaded.current === linkedNotLoaded) {
      return
    }
    linkLoaded.current = linkedNotLoaded
    loadLinked(linkedNotLoaded)
  }, [linkedNotLoaded])
  // The season being loaded: one chosen in the switcher, else one the URL names.
  const pendingSeason = chosenSeason ?? linkedNotLoaded
  const seasonDetail = summary?.seasons.find(
    (s) => s.season === summary.season
  )?.detail
  useGuildPerformanceTutorial(
    tab ?? "damage",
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
  if (segment === undefined) return <Outlet />
  if (tab === null) {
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
            : `/guild/raid/${pagePath(page)}${params.size > 0 ? `?${params}` : ""}`
        }
      />
    )
  }

  let body
  if (flags.noAccess) {
    body = <NoAccess />
  } else if (pendingSeason !== null && loadSeason.isError) {
    body = (
      <LoadFailure
        retry={() => startLoad(pendingSeason)}
        season={pendingSeason}
      />
    )
  } else if (pendingSeason !== null) {
    body = (
      <PerformanceSkeleton
        label={t("state.seasonLoading", { season: pendingSeason })}
      />
    )
  } else if (
    summaryQuery.isPending ||
    (notFound && view.season !== "latest" && listQuery.isPending)
  ) {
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
  } else if (seasonless) {
    // A season with no hits says nothing about Tokens, which reads its own data.
    const context: PerformanceContext = {
      view,
      setView,
      base,
      summary,
      seasonDetail,
      flags,
      locale,
    }
    body = (
      <>
        {flags.isUnconfirmed ? <UnconfirmedBanner /> : null}
        <Outlet context={context} />
      </>
    )
  } else if (summary.availableBosses.length === 0) {
    // The API lists every boss the season has a hit on, whatever the filter: none means no hits yet.
    body = (
      <>
        {flags.isUnconfirmed ? <UnconfirmedBanner /> : null}
        <NoHitsInSeason season={summary.season} />
      </>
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
      base,
      summary,
      seasonDetail,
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
      {summary && !flags.noAccess ? (
        <PerformanceSettings
          highlightMe={highlightMe}
          onHighlightMeChange={setHighlight}
        />
      ) : null}
      <PerformanceToolbar
        base={base}
        tab={tab}
        canRefresh={guild.canManageMembers}
        flags={flags}
        setView={setView}
        summary={summary}
        seasons={seasons}
        pendingSeason={pendingSeason}
        onPickSeason={pickSeason}
        view={view}
      />
      <AccessNotice
        flags={flags}
        isLeader={guild.canManageMembers}
        privacy={settingsQuery.data?.privacy ?? DEFAULT_PRIVACY}
      />
      {seasonless && !flags.noAccess ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="gp-seasonless-caption"
        >
          {t("seasonless.caption")}
        </p>
      ) : summary && !flags.noAccess ? (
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
        <HighlightMeContext value={highlightMe}>{body}</HighlightMeContext>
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
  seasons = [],
  pendingSeason,
  onPickSeason,
  flags,
  canRefresh,
}: {
  base: GuildRaidFilterRequest
  tab: PerformanceTab
  view: PerformanceView
  setView: (update: Partial<PerformanceView>) => void
  summary: GuildRaidSummary | undefined
  /** The switcher's seasons: the summary's, or the newest season's while a linked season loads. */
  seasons: GuildRaidSummary["seasons"] | undefined
  /** A not-loaded season being loaded: shown selected and disabled meanwhile. */
  pendingSeason: number | null
  /** Opens a stored season, or loads a not-loaded one first. */
  onPickSeason: (season: number) => void
  flags: RaidAccessFlags
  canRefresh: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const seasonless = isSeasonlessPage(tab)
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

  const isMobile = useIsMobile()
  const seasonValue =
    pendingSeason !== null
      ? String(pendingSeason)
      : summary
        ? String(summary.season)
        : undefined
  const statuses = seasonStatuses(seasons)
  const updated = observed
    ? formatRelativeTime(Date.parse(observed), locale, nowMs)
    : null

  const freshness = updated ? (
    <span className="text-sm text-muted-foreground" data-testid="gp-freshness">
      {t("toolbar.updated", { time: updated })}
    </span>
  ) : null

  return (
    <PageToolbar
      below={isMobile ? freshness : undefined}
      actions={
        <span className="flex items-center gap-2">
          {/* On a phone the actions keep the top right, so the freshness line moves under the
              toolbar rather than squeezing the Season picker underneath it. */}
          {isMobile ? null : freshness}
          {canRefresh ? (
            <IconButton
              data-testid="gp-refresh"
              disabled={raidStatus.isRefreshing}
              label={t("toolbar.refresh")}
              onClick={raidStatus.refresh}
              variant="outline"
            >
              {raidStatus.isRefreshing ? <Spinner /> : <RefreshCw />}
            </IconButton>
          ) : null}
        </span>
      }
      find={
        <>
          <ToolbarField label={t("toolbar.season")} testId="gp-season">
            <Select
              disabled={seasons.length === 0 || seasonless}
              onValueChange={(value) => onPickSeason(Number(value))}
              value={seasonValue}
            >
              <SelectTrigger aria-label={t("toolbar.season")}>
                <SelectValue placeholder={t("toolbar.seasonLoading")} />
              </SelectTrigger>
              <SelectContent position="popper">
                {seasons.map((season, index) => (
                  <SelectItem
                    disabled={season.season === pendingSeason}
                    key={season.season}
                    value={String(season.season)}
                  >
                    {t(SEASON_LABEL_KEYS[statuses[index] ?? "final"], {
                      season: season.season,
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ToolbarField>
          {seasonless && !flags.noAccess ? (
            <FiltersButton
              count={changedFilterCount(view.filter, base)}
              disabled
              testId="gp-filters"
            />
          ) : summary && !flags.noAccess ? (
            <PerformanceFiltersControl
              appliedBosses={summary.filter.bosses}
              base={base}
              available={summary.availableBosses}
              extra={
                tab === "performance" && flags.seesOthers
                  ? {
                      count: view.excluded.length > 0 ? 1 : 0,
                      // One change, so the filters and the exclusions clear together.
                      onClear: () => setView({ filter: base, excluded: [] }),
                      fields: (
                        <ExcludePlayersField
                          setView={setView}
                          summary={summary}
                          view={view}
                        />
                      ),
                    }
                  : undefined
              }
              filter={view.filter}
              onChange={(filter) => setView({ filter })}
            />
          ) : null}
          {tab === "performance" && summary && flags.seesOthers ? (
            <PerformanceControls
              setView={setView}
              summary={summary}
              view={view}
            />
          ) : null}
        </>
      }
      label={t("toolbar.label")}
      testId="gp-toolbar"
    />
  )
}
