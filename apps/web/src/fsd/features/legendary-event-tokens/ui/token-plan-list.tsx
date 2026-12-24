import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"

import { useObjectiveLabel } from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LegendaryEvent,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import { CollapsibleSection, InfoPopover, PageSection } from "@/shared/ui"
import { storedPreference, useStoredFlag, numberFormat } from "@/shared/lib"
import type { StoredPreference } from "@/shared/lib"

import {
  hasFoldedBattleRuns,
  hasMultiRowGroups,
} from "../lib/token-battle-runs"
import type {
  LaneFullClear,
  TokenPlanReady,
  TokenPlanView,
} from "../lib/token-plan-view"
import { useTokenPlanOrder } from "../model/token-plan-order"
import type { TokenPlanOrder } from "../model/token-plan-order"
import { RunMissionsSummary, TokenPlanOrderSwitch } from "./mission-order-view"
import { RunSection, RunSectionHeader, TokenGroups } from "./token-plan-rows"
import type { OpenTeamHandler } from "./token-plan-rows"

const OPEN = storedPreference("legendaryEvents", "tokenPlanOpen")
/** Whether the folded battle rows start expanded, remembered per device and shared by the event
 *  page and the plan wizard. */
const EXPAND_RUNS = storedPreference("legendaryEvents", "expandBattles")

/**
 * The Overview's collapsible Token plan (spec: Token plan list): every planned token in run
 * sections (as the forecast spends them, then the tokens no run covers), grouped by consecutive team, with running points, milestone and step markers and the Maybe flag, then one
 * fewest-tokens line per lane. Hidden while the plan is empty or not ready.
 */
export function TokenPlanList({
  eventId,
  event,
  view,
  isMobile,
  openPreference = OPEN,
  defaultOpen = false,
  trackExpand = true,
  onOpenTeam,
  chipOf,
  missionsInput,
  variant = "collapsible",
}: {
  eventId: string
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  view: TokenPlanView
  isMobile: boolean
  /** Where the open state is remembered; another page keeps its own. */
  openPreference?: StoredPreference
  defaultOpen?: boolean
  /** Report expanding it to analytics (the event page's sections do). */
  trackExpand?: boolean
  /** Makes the team names open that team's editor (the event page). */
  onOpenTeam?: OpenTeamHandler
  /** A unit's chip in a team's popover (rank, rarity, abilities from the synced roster). */
  chipOf?: (unitId: string) => EventUnitChipData
  /** A run's mission inputs, shown in its Missions order summary (the event page's Plan tab). */
  missionsInput?: (run: LegendaryEventRun) => ReactNode
  /** `section`: the event page's Plan tab, a headed section always open with the Order switch
   *  and Expand all in its heading and each run's points as a lane-coloured bar (feedback Dec 10,
   *  Plan tab A). `collapsible`: the plan wizard's collapsible section. */
  variant?: "collapsible" | "section"
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const { captureEvent } = useAnalyticsActions()
  const [open, setOpen] = useStoredFlag(openPreference, defaultOpen)
  // Remembered per device, shared by the event page and the plan wizard.
  const [order, setOrder] = useTokenPlanOrder()
  const [expandRuns, setExpandRuns] = useStoredFlag(EXPAND_RUNS, false)
  if (view.kind !== "ready" || view.plan.tokens.length === 0) return null
  const number = numberFormat(i18n.language)
  const { missionOrder, shownAs, tokens, markers } = listedOrder(view, order)
  const plan = { ...view.plan, tokens }
  const steps = missionOrder?.steps
  const slices = view.byRun
    ? [
        ...view.byRun.sections.filter((section) => section.count > 0),
        ...(view.byRun.overflow ? [view.byRun.overflow] : []),
      ]
    : [{ start: 0, count: plan.tokens.length }]
  // On a phone a team playing several rows starts as one line (LE audit 4, W5).
  const canExpandRuns =
    hasFoldedBattleRuns(plan.tokens, slices) ||
    (isMobile && hasMultiRowGroups(plan.tokens, slices))

  const toggle = () => {
    if (!open && trackExpand) {
      captureEvent({
        type: "legendary_event_token_plan_expanded",
        eventId,
        planLength: plan.tokens.length,
      })
    }
    setOpen(!open)
  }

  const controls =
    hasOrders(view) || canExpandRuns ? (
      <div className="flex flex-wrap items-center justify-between gap-2">
        {hasOrders(view) ? (
          <TokenPlanOrderSwitch
            missions={view.missionOrder !== null}
            onChange={setOrder}
            order={shownAs}
            safeFirst={view.safeFirstOrder !== null}
          />
        ) : null}
        {canExpandRuns ? (
          <Button
            className="ml-auto min-h-9"
            onClick={() => setExpandRuns(!expandRuns)}
            size="sm"
            type="button"
            variant="outline"
          >
            {expandRuns ? (
              <ChevronsDownUp aria-hidden="true" />
            ) : (
              <ChevronsUpDown aria-hidden="true" />
            )}
            {t(
              expandRuns
                ? "tokenPlan.plan.collapseAll"
                : "tokenPlan.plan.expandAll"
            )}
          </Button>
        ) : null}
      </div>
    ) : null
  const summary = (
    <span className="tabular-nums">
      {t("tokenPlan.plan.summary", {
        count: plan.tokens.length,
        points: number.format(plan.totalPoints),
      })}
    </span>
  )
  const content = (
    <>
      {view.byRun ? (
        <ol className="flex min-w-0 flex-col gap-4">
          {view.byRun.sections.map((section, sectionIndex) => (
            <RunSection
              header={
                <RunSectionHeader
                  markers={markers}
                  plan={plan}
                  section={section}
                />
              }
              key={`run${section.run}`}
              testId="token-plan-run-section"
            >
              {missionOrder?.runs[sectionIndex] ? (
                <RunMissionsSummary
                  input={missionsInput?.(missionOrder.runs[sectionIndex].run)}
                  summary={missionOrder.runs[sectionIndex]}
                />
              ) : null}
              {section.count === 0 ? (
                <p
                  className="text-sm text-muted-foreground"
                  data-testid="token-plan-run-empty"
                >
                  {t("tokenPlan.plan.byRun.empty", {
                    count: section.available,
                  })}
                </p>
              ) : (
                <TokenGroups
                  count={section.count}
                  event={event}
                  isMobile={isMobile}
                  markers={markers}
                  onOpenTeam={onOpenTeam}
                  membersByTeam={view.membersByTeam}
                  depthByTeam={view.depthByTeam}
                  chipOf={chipOf}
                  expandRuns={expandRuns}
                  start={section.start}
                  steps={steps}
                  tokens={plan.tokens}
                />
              )}
            </RunSection>
          ))}
          {view.byRun.overflow ? (
            <RunSection
              header={
                <h3 className="text-sm font-semibold">
                  {t("tokenPlan.plan.byRun.overflow", {
                    count: view.byRun.overflow.count,
                    run: view.byRun.sections.at(-1)?.unknownRun
                      ? undefined
                      : view.byRun.sections.at(-1)?.run,
                    context: view.byRun.sections.at(-1)?.unknownRun
                      ? "unknown"
                      : undefined,
                  })}
                </h3>
              }
              testId="token-plan-overflow"
            >
              <TokenGroups
                count={view.byRun.overflow.count}
                event={event}
                isMobile={isMobile}
                markers={markers}
                onOpenTeam={onOpenTeam}
                membersByTeam={view.membersByTeam}
                depthByTeam={view.depthByTeam}
                chipOf={chipOf}
                expandRuns={expandRuns}
                start={view.byRun.overflow.start}
                tokens={plan.tokens}
              />
            </RunSection>
          ) : null}
        </ol>
      ) : (
        <TokenGroups
          count={plan.tokens.length}
          event={event}
          isMobile={isMobile}
          markers={markers}
          onOpenTeam={onOpenTeam}
          membersByTeam={view.membersByTeam}
          depthByTeam={view.depthByTeam}
          chipOf={chipOf}
          expandRuns={expandRuns}
          start={0}
          tokens={plan.tokens}
        />
      )}
      {view.fullClear.length > 0 ? (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {view.fullClear.map((entry) => (
            <FullClearLine entry={entry} event={event} key={entry.laneId} />
          ))}
        </ul>
      ) : null}
    </>
  )

  if (variant === "section") {
    return (
      <PageSection
        actions={controls}
        headerTestId="legendary-event-token-plan-header"
        description={<span data-testid="token-plan-summary">{summary}</span>}
        hint={
          <InfoPopover
            className="shrink-0"
            label={t("tokenPlan.plan.info.label")}
          >
            <p>{t("tokenPlan.plan.info.body")}</p>
          </InfoPopover>
        }
        testId="legendary-event-token-plan"
        title={t("tokenPlan.plan.title")}
      >
        <Card className="py-3">
          <CardContent className="flex min-w-0 flex-col gap-3 px-3">
            {content}
          </CardContent>
        </Card>
      </PageSection>
    )
  }

  return (
    <CollapsibleSection
      headingId="legendary-event-token-plan-title"
      headingTestId="legendary-event-token-plan-header"
      onOpenChange={toggle}
      open={open}
      summary={summary}
      summaryTestId="token-plan-summary"
      testId="legendary-event-token-plan"
      title={t("tokenPlan.plan.title")}
      toggleTestId="token-plan-toggle"
    >
      <div className="flex min-w-0 flex-col gap-3">
        {controls}
        {content}
      </div>
    </CollapsibleSection>
  )
}

function FullClearLine({
  entry,
  event,
}: {
  entry: LaneFullClear
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const lane = t(`lanes.${entry.laneId}`)
  if (entry.figure.kind === "tokensPerBattle") {
    return (
      <li data-lane={entry.laneId} data-testid="token-plan-full-clear">
        {t("tokenPlan.plan.fullClear", { lane, count: entry.figure.tokens })}
      </li>
    )
  }
  const names = entry.figure.objectiveIndexes.flatMap((index) => {
    const objective = event[entry.laneId].unitsRestrictions.find(
      (candidate) => candidate.index === index
    )
    return objective ? [objectiveLabel(objective).label] : []
  })
  return (
    <li data-lane={entry.laneId} data-testid="token-plan-full-clear">
      {t("tokenPlan.plan.uncovered", {
        lane,
        objectives: new Intl.ListFormat(i18n.language, {
          style: "short",
          type: "unit",
        }).format(names),
      })}
    </li>
  )
}

const hasOrders = (view: TokenPlanReady) =>
  view.missionOrder !== null || view.safeFirstOrder !== null

/** The plan in the chosen order, falling back to points when that order doesn't exist. */
function listedOrder(view: TokenPlanReady, order: TokenPlanOrder) {
  const missionOrder = order === "missions" ? view.missionOrder : null
  if (missionOrder)
    return {
      missionOrder,
      shownAs: "missions" as const,
      tokens: missionOrder.tokens,
      markers: missionOrder.markers,
    }
  const safeFirst = order === "safeFirst" ? view.safeFirstOrder : null
  if (safeFirst)
    return {
      missionOrder: null,
      shownAs: "safeFirst" as const,
      tokens: safeFirst.tokens,
      markers: safeFirst.markers,
    }
  return {
    missionOrder: null,
    shownAs: "points" as const,
    tokens: view.plan.tokens,
    markers: view.forecast?.markers ?? [],
  }
}
