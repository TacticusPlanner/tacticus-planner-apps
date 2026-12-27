import { useCallback, useDeferredValue, useEffect, useMemo } from "react"
import type { ReactNode } from "react"
import { useOutletContext, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import {
  HreBattlesDetails,
  HreBattlesSummary,
  HreCampaignOutlook,
  HreIgnoreProgressChip,
  HreRaidsDetails,
  HreRaidsSummary,
  HseIgnoreGoalsChip,
  HseSortControl,
  RaidState,
  todayQuickFilterOptions,
  useHreRaids,
  useTodayQuickFilters,
} from "@/features/daily-raids"
import type {
  HreRaidsRequest,
  RaidLocationTarget,
} from "@/features/daily-raids"
import {
  AllMissions,
  HreEventHeader,
  HreEventSwitcher,
  hreObjectiveIcon,
  MissionTracker,
  missionName,
  ObjectiveDetails,
  PaceCard,
  TokensNeededCard,
  useHreInstance,
  useHreProgress,
  useHreTokens,
  useObjectiveHint,
  useObjectiveText,
} from "@/features/hre-missions"
import type {
  ObjectiveSuggestion,
  ObjectiveSuggestions,
} from "@/features/hre-missions"
import {
  campaignObjectiveState,
  DEFAULT_HRE_PROGRESS,
  hreAllDone,
  hreDaysLeft,
  hreMission,
  hrePaceFor,
  nextCampaignMission,
  remainingCampaignBattles,
  selectCampaignPlan,
  selectTeamPlans,
  spareTokens,
  tokenNeedRows,
} from "@/entities/hre-mission"
import type {
  HreMission,
  HreObjective,
  HreProgress,
  HreTeamPlan,
} from "@/entities/hre-mission"

import { useHreTeamRecommendations } from "@/features/team-recommendations"
import {
  CampaignBattleDialogHost,
  useCampaignBattleDialog,
} from "@/widgets/battle-preview"
import { WithEventRewardFormat } from "@/widgets/event-rewards"
import { useAnalyticsActions } from "@/shared/analytics"
import { OffersLink, offersPath } from "@/shared/ui"
import { hreObjectiveSlots } from "../model/hre-objective-slots"
import { hreTeamHints } from "../model/hre-team-hints"
import { hseStatBoostFor, runningHseFor } from "../model/running-hse"
import { useEventListView } from "../model/use-event-list-view"
import { useHreTabViewed } from "../model/use-hre-tab-viewed"
import { useRunningHses } from "../model/use-running-hse"
import type { DailiesOutletContext } from "./dailies-layout"
import { HreCampaignTeams } from "./hre/hre-campaign-teams"
import { HreTeamCard } from "./hre/hre-team-card"
import { HreTeamSummary } from "./hre/hre-team-summary"
import { DailiesEventToolbar } from "./dailies-event-toolbar"
import { HrePayoffSection } from "./hre-payoff/hre-payoff-section"
import { RaidPointsSection } from "./hre-payoff/raid-points-section"
import { useHreTutorial } from "./hre-page.tutorial"

const NO_MISSIONS: readonly HreMission[] = []
/** The raids count battles, so "Fewer raids" changes nothing here. */
const HRE_HIDDEN_QUICK_FILTERS = ["fewerRaids"] as const
/** The payoff layout's raid list hides what the HSE one does: Today's shortcut to the Filters. */
const PAYOFF_HIDDEN_QUICK_FILTERS = ["ceNodesOnly"] as const
/** With the progress ignored, which battles still need 3 medals makes no difference. */
const IGNORE_PROGRESS_HIDDEN_QUICK_FILTERS = [
  "ceNodesOnly",
  "raidableOnly",
] as const
/** The HRE tab's search parameter holding the selected instance key (HRE-only, never carried over). */
const EVENT_PARAM = "event"

/**
 * Dailies > HRE: one Hero Release Event at a time. By default the running one (or the next one as a
 * read-only preview); the switcher opens any other upcoming or past event, held in the `event` URL
 * parameter so it survives a reload. A past event shows its header and mission list only. On a
 * running event: the current mission with its progress inputs, an 'i' per objective, and a row per
 * suggestion under each objective: the raids for its campaign objective, the battles to fight by
 * hand for its manual objectives with a team per campaign, a token objective's team, and a team per
 * spare-token mode for the manual objectives (each led by the units of the running personal HSE
 * that scores in its mode). A row scrolls to its details card, in the suggestions section right
 * after the event pace. Beside it the event pace, the suggestions, the tokens the remaining missions
 * need and the campaign outlook; a preview shows the tokens and the outlook for the whole
 * event. Every event lists all missions. The raids follow the Dailies project, Filters and the
 * quick filters ("CE nodes only" among them), picked in the page toolbar with the event picker.
 * Desktop: missions on the left, the rest on the right, the pace first, then the suggestions.
 * Mobile: one column in the same order, the mission list last, collapsed behind "All missions".
 */
export function HrePage() {
  const { t } = useTranslation([
    "hre",
    "common",
    "characters",
    "dailies",
    "factions",
  ])
  const isMobile = useIsMobile()
  // The battle dialog's open state lives outside this page, so a location's info button
  // re-renders only the dialog.
  const battleDialog = useCampaignBattleDialog()
  const context = useOutletContext<DailiesOutletContext>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [quickFilters, setQuickFilters] = useTodayQuickFilters()
  const quickOptions = useMemo(
    () => todayQuickFilterOptions(quickFilters),
    [quickFilters]
  )
  const [listView, setListView] = useEventListView()
  const state = useHreInstance(searchParams.get(EVENT_PARAM))
  const ready = state.status === "ready" ? state : null
  const stale = ready?.stale ?? false
  const defaultKey = ready?.defaultKey ?? null
  const instance = ready?.instance ?? null
  const hero = ready?.hero ?? null
  // A 1.45 event (mission chains) shows the payoff layout instead of the mission tracker.
  const payoffRules = ready?.payoff ?? null
  const payoffEvent = payoffRules ? instance : null
  const rules = payoffRules ? null : (ready?.rules ?? null)
  const missions = rules?.missions ?? NO_MISSIONS
  // A running event lists the raids with the points each pays.
  const raidPoints =
    payoffEvent?.status === "running"
      ? (payoffRules?.campaignScoring ?? null)
      : null
  // Without the served rules the event shows only its header and a notice.
  const event = rules ? instance : null
  // An event from before the mission chains shows its header alone: no numbers describe it.
  const oldFormat = ready?.oldFormat ?? false
  const running = event?.status === "running"
  const past = event?.status === "past"
  const [progress, actions] = useHreProgress(
    running ? event.key : null,
    missions
  )
  const shown = running ? progress : DEFAULT_HRE_PROGRESS
  const objectiveText = useObjectiveText(
    hero,
    instance?.featuredCharacterId ?? null
  )
  const objectiveHint = useObjectiveHint(
    hero,
    instance?.featuredCharacterId ?? null
  )
  const objectiveIcon = (objective: Parameters<typeof hreObjectiveIcon>[0]) =>
    hreObjectiveIcon(objective, hero?.alliance ?? null)
  const tokens = useHreTokens()
  const { captureEvent } = useAnalyticsActions()

  const heroName = hero
    ? t(`characters:${hero.id}`, { defaultValue: hero.name })
    : (instance?.featuredCharacterId ?? "")
  const allianceName = hero
    ? (t(`common:alliances.${hero.alliance}` as never, {
        defaultValue: hero.alliance,
      }) as string)
    : null
  const arenaTokens = tokens?.arena ?? null
  const guildRaidTokens = tokens?.guildRaid ?? null
  const onslaughtTokens = tokens?.onslaught ?? null
  const salvageRunTokens = tokens?.salvageRun ?? null
  const tokenCounts = useMemo(
    () => ({
      arena: arenaTokens,
      guildRaid: guildRaidTokens,
      onslaught: onslaughtTokens,
      salvageRun: salvageRunTokens,
    }),
    [arenaTokens, guildRaidTokens, onslaughtTokens, salvageRunTokens]
  )
  // Only the mission and its objective progress shape the tokens, teams and raids below: typing
  // points, rank, what the player holds or a target keeps them (and the raids engine) as they were,
  // so a keystroke in the pace card re-renders the page without rebuilding its teams.
  const mission = progress.mission
  const [firstProgress, secondProgress] = progress.progress
  const missionProgress = useMemo(
    (): HreProgress => ({
      ...DEFAULT_HRE_PROGRESS,
      mission,
      progress: [firstProgress, secondProgress],
    }),
    [mission, firstProgress, secondProgress]
  )
  const spare = useMemo(
    () => (running ? spareTokens(missionProgress, missions, tokenCounts) : {}),
    [running, missionProgress, missions, tokenCounts]
  )
  const spareArena = spare.arena ? spare.arena.held - spare.arena.need : 0
  const campaignPlan = useMemo(
    () =>
      running
        ? selectCampaignPlan(missionProgress, missions, spareArena)
        : null,
    [running, missionProgress, missions, spareArena]
  )
  const allTeamPlans = useMemo(
    () => (running ? selectTeamPlans(missionProgress, missions, spare) : []),
    [running, missionProgress, missions, spare]
  )
  // The campaign team plays the battles to fight by hand: it is built per campaign in that fold.
  const battlePlan = allTeamPlans.find((plan) => plan.mode === "battle") ?? null
  const teamPlans = useMemo(
    () => allTeamPlans.filter((plan) => plan.mode !== "battle"),
    [allTeamPlans]
  )
  const hses = useRunningHses()
  const hseTrackersFor = useCallback(
    (mode: HreTeamPlan["mode"]) => runningHseFor(hses, mode)?.trackers ?? null,
    [hses]
  )
  const teams = useHreTeamRecommendations({
    plans: teamPlans,
    alliance: hero?.alliance ?? null,
    featuredCharacterId: instance?.featuredCharacterId ?? null,
    hseTrackersFor,
  })
  // The pace projection follows the inputs a step behind (deferred), so a keystroke or a step pick
  // repaints its field first and the projection re-renders after, never blocking the tap.
  const paceProgress = useDeferredValue(progress)
  const startRarity = hero?.initialRarity ?? null
  const pace = useMemo(
    () =>
      instance && ready && rules
        ? hrePaceFor(rules.rewards, {
            running,
            startUtc: instance.entry.startUtc,
            endUtc: instance.entry.endUtc,
            nowMs: ready.nowMs,
            points: paceProgress.points,
            rank: paceProgress.rank,
            rankAt: paceProgress.rankAt,
            mission: paceProgress.mission,
            owned: paceProgress.owned,
            target: paceProgress.target,
            startRarity,
          })
        : null,
    [instance, ready, rules, running, paceProgress, startRarity]
  )

  // A preview counts the whole event's need.
  const tokenRows =
    event && !past ? tokenNeedRows(shown, missions, tokenCounts) : []

  // A key that no longer resolves falls back to the default and leaves the URL, replacing the entry
  // so Back does not loop through it.
  useEffect(() => {
    if (!stale) return
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous)
        params.delete(EVENT_PARAM)
        return params
      },
      { replace: true }
    )
  }, [stale, setSearchParams])

  // Picking the default instance clears the parameter, so the plain tab always means "current".
  const selectInstance = (key: string) => {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous)
      if (key === defaultKey) params.delete(EVENT_PARAM)
      else params.set(EVENT_PARAM, key)
      return params
    })
    const picked = ready?.instances.find((item) => item.key === key)
    if (picked) {
      captureEvent({ type: "hre_event_switched", eventState: picked.status })
    }
  }

  const notice = (() => {
    if (!running) return t("hre:raids.notice.preview")
    if (campaignObjectiveState(progress, missions) === "met")
      return t("hre:raids.notice.met")
    const next = nextCampaignMission(progress, missions)
    return next
      ? t("hre:raids.notice.next", {
          mission: missionName(t, next.missionNumber, missions),
          objective: objectiveText(next.objective),
        })
      : t("hre:raids.notice.noneLeft")
  })()

  const heroAlliance = hero?.alliance
  const heroFaction = hero?.faction
  const hasHero = !!hero
  const request = useMemo(
    (): HreRaidsRequest | null =>
      campaignPlan
        ? {
            missionLabel: missionName(t, campaignPlan.missionNumber, missions),
            raids: campaignPlan.raids,
            // Alliance-restricted nodes wait for the featured hero's alliance.
            manual:
              campaignPlan.battles &&
              (!campaignPlan.battles.alliance || hasHero)
                ? {
                    needs: campaignPlan.battles.needs,
                    slots: campaignPlan.battles.slots,
                    alliance: campaignPlan.battles.alliance
                      ? heroAlliance
                      : undefined,
                    heroFaction: campaignPlan.battles.featured
                      ? heroFaction
                      : undefined,
                    faction: campaignPlan.battles.faction ?? undefined,
                    preferLightning: campaignPlan.battles.preferLightning,
                    countsAsRaids: campaignPlan.battles.countsAsWins,
                    allianceName: campaignPlan.battles.alliance
                      ? allianceName
                      : null,
                    heroFactionName:
                      campaignPlan.battles.featured && heroFaction
                        ? (t(`factions:${heroFaction}` as never, {
                            defaultValue: heroFaction,
                          }) as string)
                        : null,
                    factionName: campaignPlan.battles.faction
                      ? (t(
                          `factions:${campaignPlan.battles.faction}` as never,
                          { defaultValue: campaignPlan.battles.faction }
                        ) as string)
                      : null,
                  }
                : null,
            manualNotice:
              campaignPlan.battles?.alliance && !hasHero
                ? t("hre:raids.notice.noHero")
                : null,
          }
        : null,
    [
      campaignPlan,
      heroAlliance,
      heroFaction,
      hasHero,
      allianceName,
      missions,
      t,
    ]
  )
  const showBattle = battleDialog.show
  const showLocation = useCallback(
    (target: RaidLocationTarget) => {
      showBattle(target)
      captureEvent({ type: "hre_location_opened" })
    },
    [showBattle, captureEvent]
  )
  const raids = useHreRaids({
    request: event && !past ? request : null,
    projectId: context.projectId,
    quickFilters: quickOptions,
    onShowLocation: showLocation,
  })
  const campaignTeams = (
    groups: Parameters<typeof HreCampaignTeams>[0]["groups"]
  ) =>
    battlePlan ? (
      <HreCampaignTeams
        alliance={hero?.alliance ?? null}
        allianceName={allianceName}
        featuredCharacterId={instance?.featuredCharacterId ?? null}
        groups={groups}
        hero={heroName}
        hses={hses}
        missions={missions}
        plan={battlePlan}
      />
    ) : null
  // A raids or battles suggestion's details card; a team's details are its team card.
  const detailCard = (
    testId: string,
    title: string,
    objective: HreObjective,
    content: ReactNode
  ) => (
    <Card data-testid={testId}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{objectiveText(objective)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">{content}</CardContent>
    </Card>
  )
  const objectiveSuggestions = (
    objective: HreObjective,
    index: number
  ): ObjectiveSuggestions | null => {
    const items: ObjectiveSuggestion[] = []
    let note: string | null = null
    for (const slot of hreObjectiveSlots(objective, campaignPlan, teamPlans)) {
      if (slot.kind === "raids" && request?.raids) {
        items.push({
          id: "raids",
          suggestion: "raids",
          summary: (
            <HreRaidsSummary
              battlesToGo={request.raids.battlesToGo}
              raids={raids}
            />
          ),
          detail: detailCard(
            "hre-raids-card",
            t("hre:raids.raidsTitle"),
            objective,
            <HreRaidsDetails
              eventOnly={request.raids.eventOnly}
              raids={raids}
            />
          ),
        })
      } else if (slot.kind === "battles") {
        if (request?.manual) {
          items.push({
            id: "battles",
            suggestion: "battles",
            summary: <HreBattlesSummary raids={raids} />,
            detail: detailCard(
              "hre-battles-card",
              t("hre:raids.battles.title"),
              objective,
              <HreBattlesDetails
                manual={request.manual}
                raids={raids}
                renderTeams={battlePlan ? campaignTeams : undefined}
              />
            ),
          })
        } else if (request?.manualNotice) {
          note = request.manualNotice
        }
      } else if (slot.kind === "sharedBattles") {
        note = t("hre:raids.battles.shared")
      } else if (slot.kind === "team") {
        const plan = teamPlans[slot.planIndex]
        const view = teams[slot.planIndex]
        if (!plan || plan.mode === "battle" || view?.status === "hidden") {
          continue
        }
        const hse = runningHseFor(hses, plan.mode)
        const battles = plan.spare
          ? plan.spare.held - plan.spare.need
          : objective.target - (progress.progress[index] ?? 0)
        const testId = `hre-team-${plan.mode}`
        items.push({
          id: plan.mode,
          suggestion: plan.mode,
          spare: !!plan.spare,
          summary: (
            <HreTeamSummary
              battles={battles}
              plan={{ ...plan, mode: plan.mode }}
              testId={`${testId}-summary`}
              view={view}
            />
          ),
          detail: view ? (
            <HreTeamCard
              alliance={allianceName}
              hero={heroName}
              hints={hreTeamHints(plan)}
              hseEvent={hse?.name ?? null}
              missions={missions}
              plan={plan}
              statBoost={hse ? hseStatBoostFor(hse, plan.mode) : null}
              testId={testId}
              tokens={tokens?.[plan.mode] ?? null}
              view={view}
            />
          ) : null,
        })
      }
    }
    return items.length > 0 || note ? { items, note } : null
  }
  const campaignShown =
    request !== null &&
    (request.raids !== null ||
      request.manual !== null ||
      Boolean(request.manualNotice))
  const campaignCard =
    event && !past ? (
      <section className="space-y-3" data-testid="hre-raids">
        <h2 className="text-lg font-semibold">{t("hre:raids.titleNone")}</h2>
        {raids.status === "ready" ? null : <RaidState state={raids.status} />}
        {campaignShown ? null : (
          <div
            className="text-sm text-muted-foreground"
            data-testid="hre-raids-notice"
          >
            {notice}
          </div>
        )}
        {raids.status === "ready" ? (
          <HreCampaignOutlook
            daysLeft={
              ready
                ? hreDaysLeft({
                    running,
                    startUtc: event.entry.startUtc,
                    endUtc: event.entry.endUtc,
                    nowMs: ready.nowMs,
                  })
                : 0
            }
            plan={raids.plan}
            remainingBattles={remainingCampaignBattles(shown, missions)}
          />
        ) : null}
      </section>
    ) : null
  const tokensCard =
    tokenRows.length > 0 ? (
      <TokensNeededCard rows={tokenRows} synced={!!tokens} />
    ) : null
  const paceCard =
    running && rules ? (
      <div data-testid="hre-pace-section">
        <PaceCard
          actions={actions}
          factionId={hero?.faction ?? null}
          pace={pace}
          rules={rules.rewards}
          startRarity={hero?.initialRarity ?? null}
          state={progress}
        />
      </div>
    ) : null
  const tracker = running ? (
    <div data-testid="hre-tracker">
      <MissionTracker
        actions={actions}
        missions={missions}
        objectiveText={objectiveText}
        objectiveIcon={objectiveIcon}
        objectiveHint={objectiveHint}
        objectiveSuggestions={objectiveSuggestions}
        state={progress}
      />
    </div>
  ) : null
  const missionList = event ? (
    <AllMissions
      collapsed={isMobile}
      current={running ? progress.mission : null}
      missions={missions}
      objectiveText={objectiveText}
      objectiveIcon={objectiveIcon}
      objectiveHint={objectiveHint}
    />
  ) : null

  // Each open objective's suggestions: rows under it, details below the pace.
  const objectives =
    running && progress.mission < hreAllDone(missions)
      ? hreMission(missions, progress.mission).objectives
      : []
  const openSuggestions = objectives.flatMap((objective, index) => {
    if ((progress.progress[index] ?? 0) >= objective.target) return []
    const suggestions = objectiveSuggestions(objective, index)
    return suggestions && suggestions.items.length > 0
      ? [{ index, suggestions }]
      : []
  })
  const detailsSection =
    openSuggestions.length > 0 ? (
      <ObjectiveDetails objectives={openSuggestions} />
    ) : null
  // The tour points at the first objective with a suggestion.
  const suggestionsIndex = openSuggestions[0]?.index ?? -1
  useHreTutorial({
    hasSwitcher: !!ready,
    hasEvent: !!event,
    hasRaids: !!event && !past,
    running,
    suggestionsTarget:
      suggestionsIndex >= 0
        ? `hre-objective-${suggestionsIndex}-suggestions`
        : null,
    hasTokens: tokenRows.length > 0,
    payoff: payoffEvent?.status ?? null,
  })
  useHreTabViewed(
    ready
      ? ((event ?? payoffEvent ?? (oldFormat ? instance : null))?.status ??
          null)
      : null,
    running ? progress.mission : null,
    instance?.key ?? null,
    payoffEvent ? "payoff" : oldFormat ? "oldFormat" : "tracker"
  )

  return (
    <section className="space-y-5" data-testid="hre-page">
      <DailiesEventToolbar
        context={context}
        link={<OffersLink to={offersPath({ event: "hre" })} />}
        picker={
          ready ? (
            <HreEventSwitcher
              heroes={ready.heroes}
              instances={ready.instances}
              onSelect={selectInstance}
              selectedKey={instance?.key ?? null}
            />
          ) : null
        }
        raids={
          event && !past
            ? {
                quickFilters,
                onQuickFiltersChange: setQuickFilters,
                // "CE nodes only" only while a campaign event with reached nodes runs, or while on.
                hiddenQuickFilters:
                  raids.hasActiveEventBattles ||
                  quickFilters.includes("ceNodesOnly")
                    ? HRE_HIDDEN_QUICK_FILTERS
                    : [...HRE_HIDDEN_QUICK_FILTERS, "ceNodesOnly"],
              }
            : raidPoints
              ? {
                  quickFilters,
                  onQuickFiltersChange: setQuickFilters,
                  hiddenQuickFilters: listView.ignoreProgress
                    ? IGNORE_PROGRESS_HIDDEN_QUICK_FILTERS
                    : PAYOFF_HIDDEN_QUICK_FILTERS,
                  extraChips: (
                    <>
                      <HseIgnoreGoalsChip
                        onViewChange={setListView}
                        view={listView}
                      />
                      <HreIgnoreProgressChip
                        onViewChange={setListView}
                        view={listView}
                      />
                    </>
                  ),
                }
              : null
        }
        testIdPrefix="hre"
        view={
          raidPoints ? (
            <HseSortControl onViewChange={setListView} view={listView} />
          ) : undefined
        }
      />
      <div className="space-y-3">
        <div data-testid="hre-status">
          <HreEventHeader state={state} />
        </div>
        {instance && !rules && !payoffRules ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid={
              oldFormat
                ? "hre-old-format"
                : ready?.missionsPending
                  ? "hre-missions-pending"
                  : "hre-rules-missing"
            }
          >
            {oldFormat
              ? t("hre:status.oldFormat")
              : ready?.missionsPending
                ? t("hre:status.missionsPending")
                : t("hre:status.error")}
          </p>
        ) : null}
        {event && past ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-past-note"
          >
            {t("hre:status.pastNote")}
          </p>
        ) : event && !running ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-preview-note"
          >
            {t("hre:status.previewNote")}
          </p>
        ) : null}
      </div>
      {payoffEvent && payoffRules && ready ? (
        <HrePayoffSection
          endUtc={payoffEvent.entry.endUtc}
          eventKey={payoffEvent.key}
          factionId={hero?.faction ?? null}
          heroId={hero?.id ?? null}
          heroName={heroName}
          isMobile={isMobile}
          nowMs={ready.nowMs}
          prep={ready.prep ?? null}
          raids={
            raidPoints ? (
              <RaidPointsSection
                onShowLocation={showLocation}
                projectId={context.projectId}
                quickFilters={quickOptions}
                scoring={raidPoints}
                view={listView}
              />
            ) : null
          }
          rules={payoffRules}
          status={payoffEvent.status}
          startRarity={hero?.initialRarity ?? null}
          startUtc={payoffEvent.entry.startUtc}
        />
      ) : null}
      {event ? (
        isMobile ? (
          <div className="space-y-5" data-testid="hre-sections">
            {tracker}
            {paceCard}
            {detailsSection}
            {tokensCard}
            {campaignCard}
            {missionList}
          </div>
        ) : (
          <div
            className="grid grid-cols-2 items-start gap-6"
            data-testid="hre-sections"
          >
            <div className="space-y-5">
              {tracker}
              {missionList}
            </div>
            <div className="space-y-5">
              {paceCard}
              {detailsSection}
              {tokensCard}
              {campaignCard}
            </div>
          </div>
        )
      ) : null}
      <CampaignBattleDialogHost
        dialog={battleDialog}
        RewardFormat={WithEventRewardFormat}
      />
    </section>
  )
}
