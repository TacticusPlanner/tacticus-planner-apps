import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight, Flag, Pencil } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"

import {
  ASCENSION_STEP_PROGRESSION,
  LANE_TONE,
} from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { CompactProgression, EntityIcon } from "@/shared/ui"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Pressable } from "@workspace/ui/components/pressable"
import { Button } from "@workspace/ui/components/button"

import type { TokenMissionStep } from "../lib/mission-order"
import type { TokenMarker } from "../lib/run-forecast"
import {
  groupTokenBattleRuns,
  teamNameShowsLane,
  tokenGroupSummary,
} from "../lib/token-battle-runs"
import type { TokenGroupSummary } from "../lib/token-battle-runs"
import { groupTokensByTeam } from "../lib/token-groups"
import type { TeamClearDepth, TokenPlanView } from "../lib/token-plan-view"
import type { RunTokenSection } from "../lib/token-runs"
import { unknownChip } from "../lib/unit-chips"
import { BattleInfoButton } from "./battle-info"
import { LineupSwapsLine } from "./lineup-swaps-line"
import { TokenMissionSteps } from "./mission-order-view"
import { TokenObjectives } from "./token-objectives"
import { TokenTeamPopover } from "./token-popovers"
import { hasNode, numberFormat } from "@/shared/lib"

type ReadyView = Extract<TokenPlanView, { kind: "ready" }>
type PlannedTokenRow = ReadyView["plan"]["tokens"][number]

/** Opens a saved team's editor (the event page's team dialog). */
export type OpenTeamHandler = (
  laneId: LegendaryEventLaneId,
  teamId: string
) => void

// The Token plan's rows leave room for a folded row's expand button on every row. The objectives
// track takes the free width, so the points and the running total end at the card's edge, as the
// figures of the other LE tables do (LE audit 3, P1).
const ROW_GRID =
  "grid min-w-0 grid-cols-[4.5rem_7rem_minmax(0,1fr)_4rem_6.5rem] items-center gap-2"

/** A row's text: reading size on a phone (16px on touch, ui-sizing), `text-sm` in the desktop grid,
 *  whose fixed tracks are sized for it. */
function rowText(isMobile: boolean) {
  return isMobile ? "text-base pointer-fine:text-sm" : "text-sm"
}

export function RunSection({
  header,
  testId,
  children,
}: {
  header: ReactNode
  testId: string
  children: ReactNode
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2" data-testid={testId}>
      <div className="border-b pb-1">{header}</div>
      {children}
    </li>
  )
}

/** "Run 2 · Now" then, when the run uses tokens, "6 of 32 tokens · +1,136 points · ends at 6,136"
 *  (one line on desktop, wrapping to two on mobile). */
export function RunSectionHeader({
  section,
  plan,
  markers = [],
}: {
  section: RunTokenSection
  plan: ReadyView["plan"]
  /** Per plan index, what the token crosses: a reward step shows as a mark on the bar. */
  markers?: readonly (TokenMarker | undefined)[]
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const state = t(`tokenPlan.forecast.states.${section.state}`)
  const title = section.unknownRun
    ? t("tokenPlan.plan.byRun.titleUnknown", { state })
    : t("tokenPlan.plan.byRun.title", { run: section.run, state })
  const tokens = plan.tokens.slice(section.start, section.start + section.count)
  const points = tokens.reduce((sum, token) => sum + token.points, 0)
  const heading = (
    <h3
      className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-base pointer-fine:text-sm"
      data-run={section.run}
    >
      <span className="font-semibold">{title}</span>
      {section.count > 0 ? (
        <span
          className="text-muted-foreground tabular-nums"
          data-testid="token-plan-run-figures"
        >
          {t("tokenPlan.plan.byRun.figures", {
            used: number.format(section.count),
            count: section.available,
            available: number.format(section.available),
            points: number.format(points),
            ending: number.format(tokens.at(-1)?.runningPoints ?? 0),
          })}
        </span>
      ) : null}
    </h3>
  )
  if (tokens.length === 0 || points <= 0) return heading
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {heading}
      <RunPointsBar
        markers={markers.slice(section.start, section.start + section.count)}
        tokens={tokens}
      />
    </div>
  )
}

/** The run's points as one bar: a segment per run of tokens in one lane, in the lane's colour and
 *  as wide as the points it earns, with a gold mark where a token reaches a reward step (feedback
 *  Dec 10, Plan tab A). Decorative: the rows below say the same. */
function RunPointsBar({
  tokens,
  markers,
}: {
  tokens: readonly PlannedTokenRow[]
  markers: readonly (TokenMarker | undefined)[]
}) {
  const total = tokens.reduce((sum, token) => sum + token.points, 0)
  const segments: { laneId: LegendaryEventLaneId; points: number }[] = []
  for (const token of tokens) {
    const last = segments.at(-1)
    if (last?.laneId === token.laneId) last.points += token.points
    else segments.push({ laneId: token.laneId, points: token.points })
  }
  let running = 0
  const marks: { at: number; step: string }[] = []
  tokens.forEach((token, offset) => {
    running += token.points
    for (const step of markers[offset]?.steps ?? []) {
      marks.push({ at: (running / total) * 100, step })
    }
  })
  return (
    <div
      aria-hidden="true"
      className="relative flex h-1.5 min-w-0 gap-px overflow-visible rounded-full"
      data-testid="token-plan-run-bar"
    >
      {segments.map((segment, index) => (
        <span
          className={cn(
            "h-full first:rounded-l-full last:rounded-r-full",
            LANE_TONE[segment.laneId].fill
          )}
          data-lane={segment.laneId}
          key={index}
          style={{ width: `${(segment.points / total) * 100}%` }}
        />
      ))}
      {marks.map((mark, index) => (
        <span
          className="absolute top-1/2 size-3 -translate-1/2 rotate-45 rounded-xs border-2 border-card bg-gold"
          data-step={mark.step}
          data-testid="token-plan-run-bar-step"
          key={index}
          style={{ left: `${mark.at}%` }}
        />
      ))}
    </div>
  )
}

/** Plan tokens `start`..`start + count − 1` grouped by consecutive team (its name, then its
 *  members' portraits opening the team's details), each team's consecutive battles of one lane
 *  clearing the same cells folded into one expandable row. Every row has the same parts in the
 *  same places (LE audit 4, W5): the team header on its own line, then count and battles, points,
 *  cells and running total; the lane shows once, in the header, when the team's name doesn't
 *  already say it. On a phone a team playing several rows starts as one summary line. */
export function TokenGroups({
  tokens,
  start,
  count,
  markers,
  steps,
  event,
  isMobile,
  onOpenTeam,
  membersByTeam,
  depthByTeam,
  chipOf = unknownChip,
  expandRuns = false,
}: {
  tokens: readonly PlannedTokenRow[]
  start: number
  count: number
  markers: readonly (TokenMarker | undefined)[]
  /** Per plan index, the missions each token moves (the Missions order only). */
  steps?: readonly (readonly TokenMissionStep[])[]
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  isMobile: boolean
  /** Makes the team names open the team (absent where no editor exists). */
  onOpenTeam?: OpenTeamHandler
  /** Non-reserve members by team id, shown as portraits beside the team name. */
  membersByTeam: ReadonlyMap<string, readonly string[]>
  /** Each team's clear depth, for the team popover. */
  depthByTeam: ReadonlyMap<string, TeamClearDepth>
  /** A unit's chip in the team popover (rank, rarity, abilities from the synced roster). */
  chipOf?: (unitId: string) => EventUnitChipData
  /** Whether the folded battle rows (and, on a phone, the team groups) start expanded. */
  expandRuns?: boolean
}) {
  return (
    <ol className="flex min-w-0 flex-col divide-y">
      {groupTokensByTeam(tokens.slice(start, start + count)).map((group) => (
        <TokenGroupItem
          chipOf={chipOf}
          depthByTeam={depthByTeam}
          event={event}
          expandRuns={expandRuns}
          group={group}
          isMobile={isMobile}
          // Expand all / Collapse all resets every group to the new choice.
          key={`${start + group.start}-${expandRuns}`}
          markers={markers}
          membersByTeam={membersByTeam}
          onOpenTeam={onOpenTeam}
          start={start + group.start}
          steps={steps}
        />
      ))}
    </ol>
  )
}

function TokenGroupItem({
  group,
  start,
  markers,
  steps,
  event,
  isMobile,
  onOpenTeam,
  membersByTeam,
  depthByTeam,
  chipOf,
  expandRuns,
}: {
  group: { teamId: string; teamName: string; tokens: PlannedTokenRow[] }
  start: number
  markers: readonly (TokenMarker | undefined)[]
  steps: readonly (readonly TokenMissionStep[])[] | undefined
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  isMobile: boolean
  onOpenTeam: OpenTeamHandler | undefined
  membersByTeam: ReadonlyMap<string, readonly string[]>
  depthByTeam: ReadonlyMap<string, TeamClearDepth>
  chipOf: (unitId: string) => EventUnitChipData
  expandRuns: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const runs = groupTokenBattleRuns(group.tokens, start)
  const collapsible = isMobile && runs.length > 1
  const [open, setOpen] = useState(expandRuns || !collapsible)
  const laneId = group.tokens[0]?.laneId
  const lane = laneId ? t(`lanes.${laneId}`) : ""
  const summary = tokenGroupSummary(group.tokens)
  const regionId = `token-plan-group-${start}`
  // Rows show whenever no toggle does: a group folded on a phone stays readable if the viewport
  // then crosses the mobile breakpoint (rotation, resize), which removes the toggle.
  const canFold = collapsible && summary !== null
  const showRows = open || !canFold
  return (
    <li
      // The lane's colour down the group's edge (feedback Dec 10, Plan tab A).
      className={cn(
        "flex min-w-0 flex-col gap-1 border-l-3 py-3 pl-3",
        laneId ? LANE_TONE[laneId].border : "border-transparent"
      )}
      data-lane={laneId}
      data-team={group.teamId}
      data-testid="token-plan-group"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <h4 className="min-w-0 text-base font-semibold pointer-fine:text-sm">
          {laneId && !teamNameShowsLane(group.teamName, lane) ? (
            <span
              className="font-normal text-muted-foreground"
              data-testid="token-plan-group-lane"
            >
              {lane} ·{" "}
            </span>
          ) : null}
          <TeamName
            laneId={laneId}
            onOpenTeam={onOpenTeam}
            teamId={group.teamId}
            teamName={group.teamName}
          />
        </h4>
        <TokenTeamPopover
          depth={depthByTeam.get(group.teamId)}
          members={(membersByTeam.get(group.teamId) ?? []).map((unitId) =>
            chipOf(unitId)
          )}
          teamName={group.teamName}
          testId="token-plan-team-members"
        />
      </div>
      {collapsible && summary ? (
        <GroupSummaryLine
          expanded={open}
          markers={markers.slice(start, start + summary.count)}
          onToggle={() => setOpen(!open)}
          regionId={regionId}
          summary={summary}
        />
      ) : null}
      {showRows ? (
        <ol className="flex min-w-0 flex-col divide-y" id={regionId}>
          {runs.map((run) => {
            const first = run.tokens[0]
            if (run.tokens.length === 1 && first) {
              return (
                <TokenRow
                  event={event}
                  index={run.start}
                  isMobile={isMobile}
                  key={run.start}
                  marker={markers[run.start]}
                  showCount
                  steps={steps?.[run.start]}
                  token={first}
                />
              )
            }
            return (
              <TokenBattleRunRow
                defaultExpanded={expandRuns}
                event={event}
                isMobile={isMobile}
                key={run.start}
                markers={markers}
                start={run.start}
                steps={steps}
                tokens={run.tokens}
              />
            )
          })}
        </ol>
      ) : null}
    </li>
  )
}

/** A phone's one line for a team playing several rows: its tokens, the battles they span, the
 *  points and the running total, expanding to the rows (LE audit 4, W5). */
function GroupSummaryLine({
  summary,
  markers,
  expanded,
  regionId,
  onToggle,
}: {
  summary: TokenGroupSummary
  markers: readonly (TokenMarker | undefined)[]
  expanded: boolean
  regionId: string
  onToggle: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const battles =
    summary.firstBattle === summary.lastBattle
      ? t("tokenPlan.plan.battle", { battle: summary.firstBattle })
      : t("tokenPlan.plan.battles", {
          first: summary.firstBattle,
          last: summary.lastBattle,
        })
  return (
    <div
      className="flex min-w-0 flex-col gap-1 text-base pointer-fine:text-sm"
      data-testid="token-plan-group-summary"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <Pressable
            aria-controls={regionId}
            aria-expanded={expanded}
            aria-label={t(
              expanded
                ? "tokenPlan.plan.collapseRun"
                : "tokenPlan.plan.expandRun",
              { count: summary.count }
            )}
            className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-sm pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5"
            data-testid="token-plan-group-toggle"
            onClick={onToggle}
          >
            <ChevronRight
              aria-hidden="true"
              className={expanded ? "size-icon-sm rotate-90" : "size-icon-sm"}
            />
          </Pressable>
          <TokenCount count={summary.count} />
          <span className="min-w-0">{battles}</span>
        </span>
        <PointsFigure points={number.format(summary.points)} />
      </div>
      <div className="flex min-w-0 items-center justify-end gap-2">
        <RunningFigure points={number.format(summary.running)} />
      </div>
      {expanded ? null : (
        <TokenMarkerList
          milestones={markers.flatMap((marker) => marker?.milestones ?? [])}
          steps={markers.flatMap((marker) => marker?.steps ?? [])}
        />
      )}
    </div>
  )
}

function TeamName({
  laneId,
  teamId,
  teamName,
  onOpenTeam,
}: {
  laneId: LegendaryEventLaneId | undefined
  teamId: string
  teamName: string
  onOpenTeam: OpenTeamHandler | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  if (!onOpenTeam || !laneId) return <>{teamName}</>
  return (
    <Button
      variant="link"
      aria-label={t("tokenPlan.plan.openTeam", { team: teamName })}
      className="group inline-flex h-auto max-w-full items-center gap-1 rounded-sm p-0 text-left text-[length:inherit] font-normal whitespace-normal text-current hover:underline"
      data-testid="token-plan-team"
      onClick={() => onOpenTeam(laneId, teamId)}
    >
      <span className="truncate">{teamName}</span>
      <Pencil
        aria-hidden="true"
        className="size-icon-sm shrink-0 text-muted-foreground group-hover:text-foreground"
      />
    </Button>
  )
}

/** A row's token count: the event's token icon and the number. */
function TokenCount({ count }: { count: number }) {
  const { t } = useTranslation("legendaryEvents")
  const label = t("tokenPlan.plan.tokens", { count })
  return (
    <Tooltip>
      <TooltipTrigger asChild disableTouchToggle>
        <span
          className="inline-flex shrink-0 items-center gap-0.5 text-muted-foreground tabular-nums"
          data-count={count}
          data-testid="token-plan-token-count"
        >
          <EntityIcon
            size="icon"
            alt=""
            className="shrink-0"
            src={legendaryEventResourceIcon("tokens")}
          />
          <span aria-hidden="true">{count}</span>
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** A row's two mobile lines, its parts in one order on every row (LE audit 3, P2; audit 4, W5):
 *  token count and battle, then points; the cells, then the running total. The lane sits once in
 *  the team header. */
function MobileRowLines({
  toggle,
  count,
  battle,
  cells,
  points,
  running,
}: {
  toggle: ReactNode
  count: ReactNode
  battle: ReactNode
  cells: ReactNode
  points: ReactNode
  running: ReactNode
}) {
  return (
    <>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          {toggle}
          {count}
          <span className="min-w-0">{battle}</span>
        </span>
        {points}
      </div>
      <div
        className={cn(
          "flex min-w-0 items-center justify-between gap-2",
          hasNode(toggle) ? "pl-7" : null
        )}
      >
        {cells}
        {running}
      </div>
    </>
  )
}

/** Consecutive battles of one lane clearing the same cells as one row: its token count, "Battles
 *  1–11" (opening the first battle's info), the cells, the summed points and the running
 *  points after the last, then each battle's points and every milestone reached; a separate button
 *  expands the per-battle rows (which then carry the markers). */
function TokenBattleRunRow({
  event,
  tokens,
  start,
  markers,
  steps,
  isMobile,
  defaultExpanded,
}: {
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  tokens: readonly PlannedTokenRow[]
  start: number
  markers: readonly (TokenMarker | undefined)[]
  steps: readonly (readonly TokenMissionStep[])[] | undefined
  isMobile: boolean
  defaultExpanded: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const [expanded, setExpanded] = useState(defaultExpanded)
  const first = tokens[0]
  const last = tokens.at(-1)
  if (!first || !last) return null
  const number = numberFormat(i18n.language)
  const end = start + tokens.length - 1
  const regionId = `token-plan-run-${start}`
  const sum = tokens.reduce((total, token) => total + token.points, 0)
  const runMarkers = markers.slice(start, end + 1)
  const toggle = (
    <Pressable
      aria-controls={regionId}
      aria-expanded={expanded}
      aria-label={t(
        expanded ? "tokenPlan.plan.collapseRun" : "tokenPlan.plan.expandRun",
        { count: tokens.length }
      )}
      // A 44px hit area on touch around the 24px chevron (LE audit 2, X5).
      className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-sm pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5"
      data-testid="token-plan-run-toggle"
      onClick={() => setExpanded(!expanded)}
    >
      <ChevronRight
        aria-hidden="true"
        className={expanded ? "size-icon-sm rotate-90" : "size-icon-sm"}
      />
    </Pressable>
  )
  const count = <TokenCount count={tokens.length} />
  const battle = (
    <BattleInfoButton battleIndex={first.battleIndex} laneId={first.laneId}>
      {t("tokenPlan.plan.battles", {
        first: first.battleIndex + 1,
        last: last.battleIndex + 1,
      })}
    </BattleInfoButton>
  )
  const points = <PointsFigure points={number.format(sum)} />
  const running = <RunningFigure points={number.format(last.runningPoints)} />
  const cells = (
    <span className="flex min-w-0 items-center gap-2">
      <TokenObjectives
        clearedIds={first.clearedIds}
        compact
        lane={event[first.laneId]}
      />
      {tokens.some((token) => token.maybe) ? <MaybeFlag /> : null}
    </span>
  )

  return (
    <li
      className={cn("flex min-w-0 flex-col gap-1 py-1.5", rowText(isMobile))}
      data-count={tokens.length}
      data-index={start}
      data-testid="token-plan-run"
    >
      {isMobile ? (
        <MobileRowLines
          battle={battle}
          cells={cells}
          count={count}
          points={points}
          running={running}
          toggle={toggle}
        />
      ) : (
        <>
          <div className={ROW_GRID}>
            <span className="flex items-center gap-1">
              {toggle}
              {count}
            </span>
            <span>{battle}</span>
            {cells}
            <span className="text-right">{points}</span>
            <span className="text-right">{running}</span>
          </div>
        </>
      )}
      {/* A run's tokens share their swaps (`groupTokenBattleRuns`). */}
      {expanded ? null : (
        <LineupSwapsLine
          compact
          swaps={first.lineupSwaps}
          testId="token-plan-run-swaps"
        />
      )}
      {/* Each battle's points show once the run is expanded (audit W12). */}
      {expanded ? null : (
        <TokenMarkerList
          milestones={runMarkers.flatMap((marker) => marker?.milestones ?? [])}
          steps={runMarkers.flatMap((marker) => marker?.steps ?? [])}
        />
      )}
      {expanded ? (
        <ol className="flex min-w-0 flex-col divide-y" id={regionId}>
          {tokens.map((token, offset) => {
            const index = start + offset
            return (
              <TokenRow
                event={event}
                index={index}
                isMobile={isMobile}
                key={index}
                marker={markers[index]}
                steps={steps?.[index]}
                token={token}
              />
            )
          })}
        </ol>
      ) : null}
    </li>
  )
}

function PointsFigure({ points }: { points: string }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span className="font-medium tabular-nums">
      {t("tokenPlan.plan.points", { points })}
    </span>
  )
}

function RunningFigure({ points }: { points: string }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span className="shrink-0 text-muted-foreground tabular-nums">
      {t("tokenPlan.plan.running", { points })}
    </span>
  )
}

function MaybeFlag() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span
      className="text-xs text-warning-foreground"
      data-testid="token-plan-maybe"
    >
      {t("tokenPlan.plan.maybe")}
    </span>
  )
}

/** The milestones a row reaches (muted, one line when several) and the reward steps it reaches
 *  (highlighted: the moments that matter). */
function TokenMarkerList({
  milestones,
  steps,
}: {
  milestones: TokenMarker["milestones"]
  steps: TokenMarker["steps"]
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  if (milestones.length === 0 && steps.length === 0) return null
  const number = numberFormat(i18n.language)
  const milestoneItem = (key: string, text: string) => (
    <li
      className="inline-flex items-center gap-1 text-muted-foreground"
      key={key}
    >
      <Flag aria-hidden="true" className="size-icon-sm shrink-0" />
      {text}
    </li>
  )
  const first = milestones[0]
  const last = milestones.at(-1)
  return (
    <ul
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium"
      data-testid="token-plan-marker"
    >
      {milestones.length > 1 && first && last
        ? milestoneItem(
            "milestones",
            t("tokenPlan.plan.milestones", {
              first: first.milestone,
              last: last.milestone,
              currency: number.format(
                milestones.reduce((sum, entry) => sum + entry.payout, 0)
              ),
            })
          )
        : milestones.map((entry) =>
            milestoneItem(
              `m${entry.milestone}`,
              t("tokenPlan.plan.milestone", {
                milestone: entry.milestone,
                currency: number.format(entry.payout),
              })
            )
          )}
      {/* A gold chip with the step's rarity and stars, not link-blue text: it is a milestone,
          not a link (LE audit 2, P1; feedback Dec 10, Plan tab A). */}
      {steps.map((step, index) => (
        <li
          className="inline-flex items-center gap-1.5 rounded-md bg-gold/15 px-2 py-0.5 text-foreground"
          data-step={step}
          data-testid="token-plan-step-reached"
          key={`${step}${index}`}
        >
          <CompactProgression value={ASCENSION_STEP_PROGRESSION[step]} />
          {t("tokenPlan.plan.step", { step: t(`outlook.steps.${step}`) })}
        </li>
      ))}
    </ul>
  )
}

/** One planned token of the Token plan: its token count (a team's or a run's own row),
 *  battle (opening its info on the event page), cleared objectives, points and running points,
 *  then its milestone and step markers. */
function TokenRow({
  event,
  token,
  index,
  marker,
  steps,
  isMobile,
  showCount = false,
}: {
  event: Pick<LegendaryEvent, "alpha" | "beta" | "gamma">
  token: PlannedTokenRow
  index: number
  marker: TokenMarker | undefined
  steps: readonly TokenMissionStep[] | undefined
  isMobile: boolean
  /** Lead with the token count (one) instead of nothing (an expanded run's battle rows). */
  showCount?: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const battle = (
    <BattleInfoButton battleIndex={token.battleIndex} laneId={token.laneId}>
      {t("tokenPlan.plan.battle", { battle: token.battleIndex + 1 })}
    </BattleInfoButton>
  )
  const points = <PointsFigure points={number.format(token.points)} />
  const running = <RunningFigure points={number.format(token.runningPoints)} />
  const cells = (
    <span className="flex min-w-0 items-center gap-2">
      <TokenObjectives
        clearedIds={token.clearedIds}
        compact
        lane={event[token.laneId]}
      />
      {token.maybe ? <MaybeFlag /> : null}
    </span>
  )
  const lead = showCount ? <TokenCount count={1} /> : null

  return (
    <li
      className={cn("flex min-w-0 flex-col gap-1 py-1.5", rowText(isMobile))}
      data-index={index}
      data-testid="token-plan-row"
    >
      {isMobile ? (
        <MobileRowLines
          battle={battle}
          cells={cells}
          count={lead}
          points={points}
          running={running}
          toggle={null}
        />
      ) : (
        <>
          <div className={ROW_GRID}>
            <span className="flex items-center pl-7 tabular-nums">{lead}</span>
            <span>{battle}</span>
            {cells}
            <span className="text-right">{points}</span>
            <span className="text-right">{running}</span>
          </div>
        </>
      )}
      {marker ? (
        <TokenMarkerList milestones={marker.milestones} steps={marker.steps} />
      ) : null}
      {steps ? <TokenMissionSteps steps={steps} /> : null}
      <LineupSwapsLine
        compact
        swaps={token.lineupSwaps}
        testId="token-plan-row-swaps"
      />
    </li>
  )
}
