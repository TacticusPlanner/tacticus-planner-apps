import { useEffect, useRef } from "react"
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

import { guildQueries } from "@/entities/guild"
import {
  guildRaidPerformanceKeys,
  guildRaidPerformanceQueries,
  raidAccessFlags,
  TeamMinimumPlayersContext,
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
  seasonlessControls,
} from "@/entities/guild-raid/setting"
import { useGuildRaidStatus } from "@/entities/guild-raid-status"
import { apiIssue } from "@/shared/api"
import {
  formatRelativeTime,
  useDateLocale,
  useNow,
  useStoredFlag,
} from "@/shared/lib"
import {
  DisabledReason,
  FiltersButton,
  PageToolbar,
  ToolbarField,
} from "@/shared/ui"
import { PageContainer } from "@/widgets/page-container"

import type {
  PerformanceContext,
  PerformanceTab,
  SeasonlessContext,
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
import { RightNow } from "./your-overview/right-now"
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
  const locale = useDateLocale()
  const location = useLocation()
  const segment = location.pathname.split("/").filter(Boolean).at(2)
  const tab = pageOfPath(segment)
  // A page with its own read ignores the season, and the filters unless its controls keep them: the toolbar
  // greys those out and the URL keeps them untouched.
  const seasonless = isSeasonlessPage(tab)
  const usesFilters = !seasonless || seasonlessControls(tab).filters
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
    // A page that ignores the season must not lose its filters to one in the URL that isn't stored.
    ...guildRaidPerformanceQueries.summary(
      seasonless ? "latest" : view.season,
      view.filter
    ),
    enabled: flags !== null && !flags.noAccess && !settingsPending,
  })
  const summary = summaryQuery.data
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

  const notFound =
    apiIssue(summaryQuery.error, "guildRaidSeasonNotFound") !== null
  let body
  const noBossPicked = (
    <NoBossPicked
      reset={() => setView({ filter: { ...view.filter, bosses: base.bosses } })}
    />
  )
  // Your overview's cards of now, which don't depend on the season: they stay when its figures can't show.
  const rightNow =
    tab === "yourOverview" ? (
      <RightNow flags={flags} locale={locale} view={view} />
    ) : null
  if (flags.noAccess) {
    body = <NoAccess />
  } else if (seasonless && usesFilters && view.filter.bosses?.length === 0) {
    body = noBossPicked
  } else if (seasonless) {
    // The page reads its own data, so the URL's season (not stored, no hits yet) can't get in its way.
    const context: SeasonlessContext = { view, setView, base, flags, locale }
    body = (
      <>
        {flags.isUnconfirmed ? <UnconfirmedBanner /> : null}
        <Outlet context={context} />
      </>
    )
  } else if (summaryQuery.isPending) {
    body = <PerformanceSkeleton />
  } else if (notFound && view.season === "latest") {
    body = (
      <>
        <NoSeasonYet guildName={`[${guild.tag}] ${guild.name}`} />
        {rightNow}
      </>
    )
  } else if (summaryQuery.isError || !summary) {
    body = (
      <>
        <LoadFailure
          retry={() => void summaryQuery.refetch()}
          season={view.season === "latest" ? null : view.season}
        />
        {rightNow}
      </>
    )
  } else if (summary.availableBosses.length === 0) {
    // The API lists every boss the season has a hit on, whatever the filter: none means no hits yet.
    body = (
      <>
        {flags.isUnconfirmed ? <UnconfirmedBanner /> : null}
        <NoHitsInSeason season={summary.season} />
        {rightNow}
      </>
    )
  } else if (view.filter.bosses !== null && view.filter.bosses.length === 0) {
    body = (
      <>
        {noBossPicked}
        {rightNow}
      </>
    )
  } else {
    const context: PerformanceContext = {
      view,
      setView,
      base,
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
      {/* Tokens puts its own view in the Settings dialog, so it renders the button itself. */}
      {summary && !flags.noAccess && !seasonless ? (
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
        summaryFailed={summaryQuery.isError}
        view={view}
      />
      <AccessNotice
        flags={flags}
        isLeader={guild.canManageMembers}
        privacy={settingsQuery.data?.privacy ?? DEFAULT_PRIVACY}
      />
      {summary && !flags.noAccess && usesFilters ? (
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
  summaryFailed,
  flags,
  canRefresh,
}: {
  base: GuildRaidFilterRequest
  tab: PerformanceTab
  view: PerformanceView
  setView: (update: Partial<PerformanceView>) => void
  summary: GuildRaidSummary | undefined
  summaryFailed: boolean
  flags: RaidAccessFlags
  canRefresh: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const seasonless = isSeasonlessPage(tab) ? tab : null
  const controls = seasonless && seasonlessControls(seasonless)
  const queryClient = useQueryClient()
  const raidStatus = useGuildRaidStatus()
  const locale = useDateLocale()
  const nowMs = useNow(60_000)
  const status = raidStatus.query.data
  // Undefined until the status is known, and null while the guild's raid was never read.
  const observed =
    status && (status.kind === "observed" ? status.status.observedAt : null)
  const lastObserved = useRef(observed)
  useEffect(() => {
    // A refresh stored new hits, maybe the guild's first: read the performance figures again.
    if (
      observed &&
      lastObserved.current !== undefined &&
      observed !== lastObserved.current
    ) {
      void queryClient.invalidateQueries({
        queryKey: guildRaidPerformanceKeys.all,
      })
    }
    lastObserved.current = observed
  }, [observed, queryClient])

  const isMobile = useIsMobile()
  const seasonValue = summary ? String(summary.season) : undefined
  const statuses = seasonStatuses(summary?.seasons ?? [])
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
              disabled={!summary && !controls}
              onValueChange={(value) =>
                setView({
                  season:
                    Number(value) === summary?.seasons[0]?.season
                      ? "latest"
                      : Number(value),
                })
              }
              open={controls ? false : undefined}
              value={controls ? "" : seasonValue}
            >
              {seasonless && controls ? (
                <DisabledReason reason={t(`seasonless.reason.${seasonless}`)}>
                  <SelectTrigger aria-label={t("toolbar.season")}>
                    <SelectValue
                      placeholder={t(`seasonless.${controls.season}`)}
                    />
                  </SelectTrigger>
                </DisabledReason>
              ) : (
                <SelectTrigger aria-label={t("toolbar.season")}>
                  <SelectValue placeholder={t("toolbar.seasonLoading")} />
                </SelectTrigger>
              )}
              <SelectContent position="popper">
                {(summary?.seasons ?? []).map((season, index) => (
                  <SelectItem key={season.season} value={String(season.season)}>
                    {t(SEASON_LABEL_KEYS[statuses[index] ?? "final"], {
                      season: season.season,
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ToolbarField>
          {seasonless && !controls?.filters && !flags.noAccess ? (
            <DisabledReason reason={t(`seasonless.reason.${seasonless}`)}>
              <FiltersButton
                count={changedFilterCount(view.filter, base)}
                testId="gp-filters"
              />
            </DisabledReason>
          ) : (summary || (seasonless && summaryFailed)) && !flags.noAccess ? (
            <PerformanceFiltersControl
              base={base}
              bosses={
                summary && {
                  applied: summary.filter.bosses,
                  available: summary.availableBosses,
                }
              }
              extra={
                summary && tab === "performance" && flags.seesOthers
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
