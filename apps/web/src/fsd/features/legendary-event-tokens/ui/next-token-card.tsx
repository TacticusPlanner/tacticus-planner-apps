import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"
import { Dices, ShieldCheck } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import { EventUnitChip, LANE_TONE } from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LegendaryEvent,
  LegendaryEventAnnotationStatus,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"

import { bonusAttemptToken, formatChance } from "../lib/bonus-attempts"
import type { BonusAttempt } from "../lib/bonus-attempts"
import { lineupMemberIds } from "../lib/lineup-variants"
import { gainsFromProgress } from "../lib/mission-gains"
import type { MissionGain } from "../lib/mission-gains"
import type { TokenMissionStep } from "../lib/mission-order"
import { groupUpNext } from "../lib/token-groups"
import type { NextTokenChoice, PlannedToken } from "../lib/token-plan"
import {
  missionsNextToken,
  safetyTier,
  tokenClearBand,
  upNextTokens,
} from "../lib/token-plan-view"
import type { NextTokenEmpty, TokenPlanView } from "../lib/token-plan-view"
import { unknownChip } from "../lib/unit-chips"
import { useTokenPlanOrder } from "../model/token-plan-order"
import type { TokenPlanOrder } from "../model/token-plan-order"
import { useNextTokenShape } from "../model/use-next-token-shape"
import { useNextTokenShown } from "../model/use-next-token-shown"
import { useTokenShown } from "../model/use-token-shown"
import { NextTokenSkeleton } from "./next-token-skeleton"
import { TokenPlanOrderSwitch } from "./mission-order-view"
import { BattleInfoButton } from "./battle-info"
import { OtherTries } from "./bonus-other-tries"
import { LineupSwapsLine } from "./lineup-swaps-line"
import { ActionButton, TokenMarkButtons } from "./token-mark-buttons"
import { TokenObjectives } from "./token-objectives"
import { TokenMissionsPopover } from "./token-popovers"
import { UpNextTable } from "./up-next-table"
import { hasNode, numberFormat } from "@/shared/lib"
import { EmptyState, EntityIcon, PageSection } from "@/shared/ui"

/** How many rows Up next lists (a row may hold several of one team's tokens). */
const UP_NEXT_ROWS = 5

export type MarkTokenHandler = (
  laneId: LegendaryEventLaneId,
  battleIndex: number,
  objectiveIds: number[],
  status: LegendaryEventAnnotationStatus,
  /** The token's team: what it can't clear is up to the handler (`tokenMarkOutcome`). */
  teamId: string,
  /** The team's shown name, for the message saying what the action did. */
  teamName: string
) => void

/** Try another team: ends a team before `battleIndex` (its depth becomes the battles before it) without
 *  marking any cell, so the plan moves on to other teams. */
export type StopTeamHandler = (
  laneId: LegendaryEventLaneId,
  battleIndex: number,
  teamId: string,
  teamName: string
) => void

/** Didn't clear on a bonus attempt: the team doesn't try that battle (or a later one) again this
 *  run, so the card shows the next attempt. */
export type BonusMissHandler = (attempt: BonusAttempt) => void

/** The card showed a playable Next token (analytics remember it to see whether sync clears it). */
export type TokenShownHandler = (token: PlannedToken) => void

/** Opens a lane's Teams section, scrolled to one team's card when `teamId` is given. */
export type OpenTeamsHandler = (
  laneId: LegendaryEventLaneId,
  teamId?: string
) => void

type ReadyView = Extract<TokenPlanView, { kind: "ready" }>

/**
 * The run tab's Next token card (spec: Next token card heads the run tab): the battle to play next
 * with its team, points, cleared cells and reason, and the Maybe clear / Stop here mark
 * actions (plus Try another team on a likely clear), then the next five planned tokens as a table
 * (battle, cells, team, points) with View full plan; or what is missing for a plan.
 * A Points / Missions switch (shared with the Token plan) reads the plan in Missions order, with
 * the missions each token moves and the run's mission ticks. Hidden on an archived event and when
 * signed out.
 */
export function NextTokenCard({
  eventId,
  event,
  view,
  isMobile,
  onMarkToken,
  onStopTeam,
  onBonusMiss,
  onTokenShown,
  run = null,
  onOpenTeams,
  onViewPlan,
  missionsInput,
  syncStatus,
  noTeamsState,
  chipOf = unknownChip,
}: {
  eventId: string
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  view: TokenPlanView
  isMobile: boolean
  /** Absent while marks cannot be written (the plan has not loaded). */
  onMarkToken: MarkTokenHandler | undefined
  /** Try another team on a likely-clear token; absent while depths cannot be written. */
  onStopTeam?: StopTeamHandler
  /** Didn't clear on a bonus attempt; absent while marks cannot be written. */
  onBonusMiss?: BonusMissHandler
  /** The shown token, once per battle and team while it can be marked. */
  onTokenShown?: TokenShownHandler
  /** The current run, so a token still shown after a run change reports again. */
  run?: number | null
  onOpenTeams: OpenTeamsHandler
  /** Opens the full token plan. */
  onViewPlan?: () => void
  /** The run's mission ticks, shown in Missions order (the plan feature's quick input). */
  missionsInput?: ReactNode
  /** The last sync and Sync now, under the heading (LE audit 4, R3). */
  syncStatus?: ReactNode
  /** Shown before the event has a team, in place of the Create team prompt (the page's suggested
   *  first teams). */
  noTeamsState?: ReactNode
  /** A unit's chip in the team popover (rank, rarity, abilities from the synced roster). */
  chipOf?: (unitId: string) => EventUnitChipData
}) {
  const { t } = useTranslation("legendaryEvents")
  const [order, setOrder] = useTokenPlanOrder()
  useNextTokenShown(eventId, view)
  const shape = useNextTokenShape(eventId, view)
  const { ordered, listed, shown, order: shownAs } = shownOrder(view, order)
  const changed = useChangedFlag(
    shown ? `${shown.laneId}:${shown.battleIndex}:${shown.teamId}` : null
  )
  if (view.kind === "hidden") return null
  const canOrder =
    view.kind === "ready" &&
    (view.missionOrder !== null || view.safeFirstOrder !== null)
  const shownLane = shown?.laneId ?? null
  // Where the shown token sits in the run (or the plan): "token 1 of 30".
  const runLength =
    view.kind === "ready" ? (view.runEnd ?? view.plan.tokens.length) : 0

  return (
    // The heading sits above the card, as every section's does (LE audit 2, X3). While loading,
    // the Order switch itself holds its place unseen: on a phone it wraps to a row of its own, so
    // only its real width keeps the card from moving down when it appears.
    <PageSection
      actions={
        canOrder && view.next ? (
          <span data-testid="next-token-order">
            <TokenPlanOrderSwitch
              missions={view.missionOrder !== null}
              onChange={setOrder}
              order={shownAs}
              safeFirst={view.safeFirstOrder !== null}
            />
          </span>
        ) : view.kind === "loading" && shape === "token" ? (
          <Skeleton
            aria-hidden="true"
            className="rounded-lg"
            data-testid="next-token-order-placeholder"
          >
            <div className="invisible">
              <TokenPlanOrderSwitch
                missions
                onChange={setOrder}
                order={order}
                safeFirst
              />
            </div>
          </Skeleton>
        ) : undefined
      }
      description={syncStatus}
      testId="legendary-event-next-token"
      title={t("tokenPlan.nextToken.title")}
    >
      {/* A ring for a moment when the next token changes (a sync or a mark moved it), so the new
          battle doesn't pass unnoticed (LE audit 4, R3). */}
      <Card
        className={cn(
          // The token's lane colour along the top (feedback Dec 10, run tab A); always there, so
          // the content doesn't move when a token shows.
          "border-t-4 py-4 transition-shadow duration-500",
          shownLane ? LANE_TONE[shownLane].border : "border-t-transparent",
          changed && "ring-2 ring-primary"
        )}
        data-changed={changed ? "true" : undefined}
        data-testid="next-token-card"
        // Names the card in web vitals attribution, which is otherwise its class list.
        id="le-next-token"
      >
        {/* The token sits beside its actions by the card's width, not the window's: the nav and the
            event sidebar can leave a wide window with a narrow card. */}
        <CardContent className="@container/next-token">
          {view.kind === "loading" ? (
            <div data-testid="next-token-loading">
              <span className="sr-only">
                {t("tokenPlan.nextToken.loading")}
              </span>
              <NextTokenSkeleton isMobile={isMobile} shape={shape} />
            </div>
          ) : null}
          {view.kind === "unavailable" ? (
            <Note testId="next-token-unavailable">
              {t("tokenPlan.nextToken.unavailable")}
            </Note>
          ) : null}
          {view.kind === "planError" ? (
            <Note testId="next-token-plan-error">{t("teams.loadError")}</Note>
          ) : null}
          {view.kind === "ready" && view.empty && view.bonus ? (
            <BonusAttempts
              bonus={view.bonus}
              chipOf={chipOf}
              event={event}
              isMobile={isMobile}
              onBonusMiss={onMarkToken ? onBonusMiss : undefined}
              onTokenShown={onTokenShown}
              run={run}
              view={view}
            />
          ) : null}
          {view.kind === "ready" && view.empty && !view.bonus ? (
            view.empty.kind === "noTeams" && hasNode(noTeamsState) ? (
              noTeamsState
            ) : (
              <NextTokenEmptyNote
                empty={view.empty}
                onOpenTeams={onOpenTeams}
              />
            )
          ) : null}
          {view.kind === "ready" && view.next && ordered ? (
            <div className="flex flex-col gap-3" data-order="missions">
              <TokenView
                event={event}
                isMobile={isMobile}
                onMarkToken={onMarkToken}
                onStopTeam={onStopTeam}
                onTokenShown={onTokenShown}
                run={run}
                chipOf={chipOf}
                gains={ordered.gains}
                position={{ index: ordered.index + 1, count: runLength }}
                reason={t("tokenPlan.nextToken.reasons.missionsOrder")}
                token={ordered.token}
                view={view}
              />
              {hasNode(missionsInput) ? (
                <div
                  className="flex min-w-0 flex-col gap-2 border-t pt-3"
                  data-testid="next-token-missions-input"
                >
                  {missionsInput}
                </div>
              ) : null}
              <UpNext
                chipOf={chipOf}
                event={event}
                isMobile={isMobile}
                nextIndex={ordered.index}
                onViewPlan={onViewPlan}
                runEnd={view.runEnd}
                steps={view.missionOrder?.steps}
                tokens={view.missionOrder?.tokens ?? []}
                total={view.plan.tokens.length}
                view={view}
              />
            </div>
          ) : null}
          {view.kind === "ready" && listed ? (
            <div className="flex flex-col gap-3" data-order={shownAs}>
              <TokenView
                event={event}
                isMobile={isMobile}
                onMarkToken={onMarkToken}
                onStopTeam={onStopTeam}
                onTokenShown={onTokenShown}
                run={run}
                chipOf={chipOf}
                gains={gainsFromProgress(listed.missions?.progressed ?? [])}
                position={{ index: listed.choice.index + 1, count: runLength }}
                reason={nextTokenReason(t, listed.choice)}
                token={listed.choice.token}
                view={view}
              />
              <UpNext
                chipOf={chipOf}
                event={event}
                isMobile={isMobile}
                nextIndex={listed.choice.index}
                onViewPlan={onViewPlan}
                runEnd={view.runEnd}
                steps={undefined}
                tokens={listed.tokens}
                total={view.plan.tokens.length}
                view={view}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </PageSection>
  )
}

/** What the card shows in the chosen order (falling back to points when it doesn't exist): the
 *  Missions order's next token (`ordered`), else the points or Safe first order's next token, its
 *  missions and tokens (`listed`); `shown` is the token on the card. */
function shownOrder(view: TokenPlanView, order: TokenPlanOrder) {
  if (view.kind !== "ready" || !view.next)
    return {
      ordered: null,
      listed: null,
      shown: null,
      order: "points" as const,
    }
  const ordered = order === "missions" ? missionsNextToken(view) : null
  if (ordered) return { ordered, listed: null, shown: ordered.token, order }
  const safe =
    order === "safeFirst" && view.safeFirstOrder?.next
      ? view.safeFirstOrder
      : null
  const listed = {
    choice: safe?.next ?? view.next,
    missions: safe ? safe.missions : view.missions,
    tokens: safe?.tokens ?? view.plan.tokens,
  }
  return {
    ordered: null,
    listed,
    shown: listed.choice.token,
    order: safe ? ("safeFirst" as const) : ("points" as const),
  }
}

/** How long the card is ringed after its token changes. */
const CHANGED_MS = 2500

/** True for a moment after `key` changes from one non-null value to another. */
function useChangedFlag(key: string | null) {
  const [previous, setPrevious] = useState(key)
  // Counts the changes, so a second change while ringed restarts the timer.
  const [change, setChange] = useState<number | null>(null)
  if (key !== previous) {
    setPrevious(key)
    if (previous !== null && key !== null) {
      setChange((count) => (count ?? 0) + 1)
    }
  }
  useEffect(() => {
    if (change === null) return
    const timer = setTimeout(() => setChange(null), CHANGED_MS)
    return () => clearTimeout(timer)
  }, [change])
  return change !== null
}

function TokenView({
  event,
  view,
  token,
  reason: reasonText,
  isMobile,
  onMarkToken,
  onStopTeam,
  onTokenShown,
  run,
  gains,
  chipOf,
  position,
  bonus,
}: {
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  view: ReadyView
  token: PlannedToken
  /** A bonus attempt past the team's estimate: its chance replaces the clear band, and Didn't
   *  clear replaces the mark actions. */
  bonus?: { chance: number | null; onMiss: (() => void) | undefined }
  /** The token's place in the run's plan (1-based) and the run's planned tokens. */
  position: { index: number; count: number }
  /** Why this token is next. */
  reason: string
  isMobile: boolean
  onMarkToken: MarkTokenHandler | undefined
  onStopTeam: StopTeamHandler | undefined
  onTokenShown: TokenShownHandler | undefined
  run: number | null
  /** The missions it moves. */
  gains: readonly MissionGain[]
  chipOf: (unitId: string) => EventUnitChipData
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const lane = t(`lanes.${token.laneId}`)
  const battle = token.battleIndex + 1
  const members = lineupMemberIds(
    view.membersByTeam.get(token.teamId) ?? [],
    token.lineupSwaps
  )
  const swappedIn = new Set(token.lineupSwaps?.map((swap) => swap.in))
  const reasonLine =
    view.upcoming === null
      ? reasonText
      : view.upcoming.run === null
        ? t("tokenPlan.nextToken.upcomingUnknown", { reason: reasonText })
        : t("tokenPlan.nextToken.upcoming", {
            reason: reasonText,
            run: view.upcoming.run,
          })
  const canMark =
    onMarkToken !== undefined && view.upcoming === null && token.playableNow
  useTokenShown(token, run, canMark ? onTokenShown : undefined)
  const teamDepth = view.depthByTeam.get(token.teamId)
  const band = bonus ? null : tokenClearBand(teamDepth, token.battleIndex)

  return (
    <div
      className="flex min-w-0 flex-col gap-3 @4xl/next-token:flex-row @4xl/next-token:items-center @4xl/next-token:gap-4"
      data-battle={token.battleIndex}
      data-lane={token.laneId}
      data-team={token.teamId}
      data-testid="next-token-view"
    >
      <div className="flex min-w-0 flex-col gap-3 @4xl/next-token:min-w-md @4xl/next-token:flex-1">
        {/* The battle to play is the token's title, with its points beside it (REQ-176); the
            lane and the token's place in the run above it in the lane's colour (feedback Dec 10,
            run tab A). The battle never truncates: on a narrow phone the points wrap below it. */}
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-min flex-1 flex-col">
            <span
              className={cn(
                "text-sm font-medium",
                LANE_TONE[token.laneId].text
              )}
              data-testid="next-token-position"
            >
              {position.count > 0 && position.index <= position.count
                ? t("tokenPlan.nextToken.position", {
                    lane,
                    index: position.index,
                    count: position.count,
                  })
                : lane}
            </span>
            <h3
              className="text-2xl font-semibold"
              data-testid="next-token-battle"
            >
              <BattleInfoButton
                battleIndex={token.battleIndex}
                className="font-semibold"
                laneId={token.laneId}
                truncate={false}
              >
                {t("tokenPlan.nextToken.battleOnly", { battle })}
              </BattleInfoButton>
            </h3>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary/15 px-2 py-1 text-base font-semibold text-primary tabular-nums md:px-3 md:text-xl"
            data-testid="next-token-points"
          >
            <EntityIcon
              alt=""
              className="shrink-0"
              size="icon-md"
              src={legendaryEventResourceIcon("points")}
            />
            {t("tokenPlan.nextToken.points", {
              points: number.format(token.points),
            })}
          </span>
        </div>
        <TokenObjectives
          clearedIds={token.clearedIds}
          lane={event[token.laneId]}
          large
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="min-w-0 flex-1 text-sm text-muted-foreground"
              data-testid="next-token-team"
            >
              {t("tokenPlan.nextToken.teamLabel")}{" "}
              <span className="font-semibold text-foreground">
                {token.teamName}
              </span>
            </span>
            <TokenMissionsPopover
              gains={gains}
              testId="next-token-progresses"
            />
          </div>
          {/* The team as the board's tiles, five across, following the unit tile settings. */}
          <ul
            className="grid min-w-0 grid-cols-5 gap-1 md:grid-cols-[repeat(5,minmax(0,7rem))]"
            data-testid="next-token-team-details"
          >
            {members.map((unitId) => (
              <li
                className={cn(
                  "flex min-w-0 flex-col",
                  // A unit the Missions order swaps in for this battle.
                  swappedIn.has(unitId) && "rounded-md ring-2 ring-primary"
                )}
                data-swapped={swappedIn.has(unitId) ? "true" : undefined}
                key={unitId}
              >
                <EventUnitChip card focusable unit={chipOf(unitId)} />
              </li>
            ))}
          </ul>
          <LineupSwapsLine
            swaps={token.lineupSwaps}
            testId="next-token-swaps"
          />
        </div>
        <div className="flex min-w-0 items-start gap-1.5 text-sm">
          {bonus ? (
            <Dices
              aria-hidden="true"
              className="mt-0.5 size-icon shrink-0 text-muted-foreground"
            />
          ) : (
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-icon shrink-0",
                band === "sure"
                  ? "text-success-foreground"
                  : "text-muted-foreground"
              )}
            />
          )}
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            {bonus ? (
              <span
                className="font-medium text-(--season-fit-caution)"
                data-testid="next-token-chance"
              >
                {bonus.chance === null
                  ? t("tokenPlan.nextToken.bonus.chanceUnknown")
                  : t("tokenPlan.nextToken.bonus.chance", {
                      chance: formatChance(i18n.language, bonus.chance),
                    })}
              </span>
            ) : null}
            {band ? (
              <span
                className={cn(
                  "font-medium",
                  band === "sure"
                    ? "text-success-foreground"
                    : "text-(--season-fit-caution)"
                )}
                data-band={band}
                data-testid="next-token-clear-band"
              >
                {band === "sure"
                  ? t("tokenPlan.nextToken.clear.sure")
                  : teamDepth && (teamDepth.sureDepth ?? 0) > 0
                    ? t("tokenPlan.nextToken.clear.likelySure", {
                        sure: teamDepth.sureDepth,
                      })
                    : t("tokenPlan.nextToken.clear.likely")}
              </span>
            ) : null}
            {token.maybe ? (
              <span
                className="text-muted-foreground"
                data-testid="next-token-maybe"
              >
                {t("tokenPlan.nextToken.maybe")}
              </span>
            ) : null}
            <p
              className="text-muted-foreground"
              data-testid="next-token-reason"
            >
              {reasonLine}
            </p>
          </div>
        </div>
      </div>
      {canMark && bonus?.onMiss ? (
        <div className="flex">
          <ActionButton
            ariaLabel={t("tokenPlan.nextToken.bonus.missLabel", {
              team: token.teamName,
              lane,
              battle,
            })}
            hint={t("tokenPlan.nextToken.bonus.missHint")}
            isMobile={isMobile}
            onClick={bonus.onMiss}
            testId="next-token-bonus-miss"
          >
            {t("tokenPlan.nextToken.bonus.miss")}
          </ActionButton>
        </div>
      ) : null}
      {canMark && !bonus ? (
        <TokenMarkButtons
          isMobile={isMobile}
          onMarkToken={onMarkToken}
          onStopTeam={
            band === "likely" && token.battleIndex > 0 ? onStopTeam : undefined
          }
          testIdPrefix="next-token"
          token={token}
        />
      ) : null}
    </div>
  )
}

/** The schedule: the next five planned tokens after the next one (plan-wide numbers) as a table
 *  with their teams, and View full plan. */
function UpNext({
  event,
  view,
  tokens,
  nextIndex,
  steps,
  total,
  runEnd,
  isMobile,
  onViewPlan,
  chipOf,
}: {
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  view: Pick<ReadyView, "membersByTeam" | "depthByTeam">
  chipOf: (unitId: string) => EventUnitChipData
  /** The plan's tokens in the shown order. */
  tokens: readonly PlannedToken[]
  nextIndex: number
  /** Per token, the missions it moves (Missions order only). */
  steps: readonly (readonly TokenMissionStep[])[] | undefined
  total: number
  /** The plan index the current run ends at: Up next stops at the run's tokens. */
  runEnd: number | null
  isMobile: boolean
  onViewPlan: (() => void) | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const upcoming = groupUpNext(
    upNextTokens({ tokens }, { index: nextIndex }, tokens.length, runEnd),
    UP_NEXT_ROWS,
    steps !== undefined,
    (token) => safetyTier(view.depthByTeam.get(token.teamId), token)
  )
  if (upcoming.length === 0) return null
  return (
    <section
      aria-labelledby="next-token-up-next-title"
      className="flex min-w-0 flex-col gap-1 border-t pt-3"
      data-testid="next-token-up-next"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          className="text-base font-semibold pointer-fine:text-sm"
          id="next-token-up-next-title"
        >
          {t("tokenPlan.nextToken.upNext")}
        </h3>
        {onViewPlan ? (
          <Button
            className="h-auto px-0"
            data-testid="next-token-view-plan"
            onClick={onViewPlan}
            type="button"
            variant="link"
          >
            {runEnd === null
              ? t("tokenPlan.nextToken.viewPlan", { count: total })
              : t("tokenPlan.nextToken.viewRunPlan", { count: runEnd })}
          </Button>
        ) : null}
      </div>
      <UpNextTable
        chipOf={chipOf}
        depthByTeam={view.depthByTeam}
        groups={upcoming}
        event={event}
        isMobile={isMobile}
        membersByTeam={view.membersByTeam}
        steps={steps}
      />
    </section>
  )
}

/** Why the Next token is next; the safest path names the milestone (and step) it still reaches. */
function nextTokenReason(
  t: TFunction<"legendaryEvents">,
  next: NextTokenChoice
) {
  if (next.reason !== "safestToMilestone" || !next.goal) {
    return t(`tokenPlan.nextToken.reasons.${next.reason}`)
  }
  return next.goal.step
    ? t("tokenPlan.nextToken.reasons.safestToStep", {
        milestone: next.goal.milestone,
        step: t(`outlook.steps.${next.goal.step}`),
      })
    : t("tokenPlan.nextToken.reasons.safestToMilestone", {
        milestone: next.goal.milestone,
      })
}

/**
 * Bonus attempts (spec: bonus attempts when the plan runs out): the teams have nothing left to
 * clear but the run still has tokens, so the best battle past a team's estimate shows as the token,
 * with its rough chance and Didn't clear; up to two more tries are listed under it.
 */
function BonusAttempts({
  bonus,
  event,
  view,
  isMobile,
  onBonusMiss,
  onTokenShown,
  run,
  chipOf,
}: {
  bonus: NonNullable<ReadyView["bonus"]>
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  view: ReadyView
  isMobile: boolean
  onBonusMiss: BonusMissHandler | undefined
  onTokenShown: TokenShownHandler | undefined
  run: number | null
  chipOf: (unitId: string) => EventUnitChipData
}) {
  const { t } = useTranslation("legendaryEvents")
  const [first, ...others] = bonus.attempts
  if (!first) return null
  return (
    <div className="flex flex-col gap-3" data-testid="next-token-bonus">
      <TokenView
        bonus={{
          chance: first.chance,
          onMiss: onBonusMiss ? () => onBonusMiss(first) : undefined,
        }}
        chipOf={chipOf}
        event={event}
        gains={[]}
        isMobile={isMobile}
        onMarkToken={onBonusMiss ? noMark : undefined}
        onStopTeam={undefined}
        onTokenShown={onTokenShown}
        position={{ index: 0, count: 0 }}
        reason={t("tokenPlan.nextToken.bonus.reason", {
          count: bonus.spareTokens,
        })}
        run={run}
        token={bonusAttemptToken(first)}
        view={view}
      />
      <OtherTries attempts={others} />
    </div>
  )
}

/** The bonus token view only reads whether marks can be written; it never marks a cell. */
const noMark: MarkTokenHandler = () => undefined

function NextTokenEmptyNote({
  empty,
  onOpenTeams,
}: {
  empty: NextTokenEmpty
  onOpenTeams: OpenTeamsHandler
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  // A titled empty state in every case, as the other run tab sections have (LE audit 3, R5).
  if (empty.kind === "allCleared") {
    return (
      <EmptyState
        className="border-0 py-6"
        description={t("tokenPlan.nextToken.allCleared")}
        testId="next-token-all-cleared"
        title={t("tokenPlan.nextToken.emptyTitle.allCleared")}
      />
    )
  }
  const lane = t(`lanes.${empty.laneId}`)
  const text =
    empty.kind === "noTeams"
      ? t("tokenPlan.nextToken.noTeams", { lane })
      : empty.kind === "noDepth"
        ? t("tokenPlan.nextToken.noDepth", { team: empty.teamName })
        : t("tokenPlan.nextToken.nothingLeft", {
            points: numberFormat(i18n.language).format(empty.points),
            lane,
          })
  // An empty state with one way forward (audit E17), not a bare link.
  return (
    <EmptyState
      // Inside the card already: no second (dashed) box around it.
      className="border-0 py-6"
      actions={
        <Button
          data-lane={empty.laneId}
          data-testid={`next-token-${empty.kind}`}
          onClick={() =>
            onOpenTeams(
              empty.laneId,
              empty.kind === "noDepth" ? empty.teamId : undefined
            )
          }
          type="button"
          variant="outline"
        >
          {empty.kind === "noTeams"
            ? t("teams.add")
            : empty.kind === "noDepth"
              ? t("tokenPlan.nextToken.openTeam")
              : t("tokenPlan.nextToken.openTeams")}
        </Button>
      }
      description={text}
      testId="next-token-empty"
      title={t(
        empty.kind === "noTeams"
          ? "tokenPlan.nextToken.emptyTitle.noTeams"
          : "tokenPlan.nextToken.emptyTitle.waiting"
      )}
    />
  )
}

function Note({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <p className="text-sm text-muted-foreground" data-testid={testId}>
      {children}
    </p>
  )
}
