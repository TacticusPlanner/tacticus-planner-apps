import { useState } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import {
  Check,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Trash2,
  TriangleAlert,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Badge } from "@workspace/ui/components/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import {
  MIN_TEAM_MEMBERS,
  useObjectiveLabel,
  EventUnitChip,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLane,
  EventUnitChipData,
} from "@/entities/legendary-event"
import {
  ClearDepthEditor,
  depthEstimateContext,
  editStartsFromEstimate,
} from "@/features/legendary-event-plan"
import type { DepthEstimateContext } from "@/features/legendary-event-plan"
import { useDebouncedCommit, numberFormat } from "@/shared/lib"
import { TruncatedText, ObjectiveIcon } from "@/shared/ui"

import { TeamPower } from "./team-card-figures"
import {
  depthRange,
  depthSummaryClauses,
  teamDepthBar,
} from "../../../model/legendary-event/teams/team-depth-bar"
import type {
  DepthBar,
  DepthTone,
} from "../../../model/legendary-event/teams/team-depth-bar"
import type { TeamCardViewModel } from "../../../model/legendary-event/teams/teams.view-model"

const FULL_TEAM = 5

export interface TeamCardActions {
  onEdit: () => void
  onDelete: () => void
  /** Called once a run of stepper edits settles, with the final manual depth and the estimate
   *  shown when the run started. */
  onDepthChange: (depth: number | null, shown: DepthEstimateContext) => void
  /** Use estimate: the manual depth is cleared so the estimate (`estimate`) shows again. */
  onUseEstimate: (estimate: number) => void
}

/**
 * One team on a lane, laid out to scan (design D4, feedback Dec 9–10): a header line with the
 * name, the "N/5" badge for a partial team, a coverage strip with one slot per lane objective
 * (covered ones with their points), the range pill and the actions menu; the members (and the
 * reserve) five across as unit cards that follow the unit tile view; the depth as a bar over the
 * lane's battles (the ones already cleared in grey) with one summary line under it; and a Details
 * fold with Team power and what the same team cleared last run. The range pill starts after the
 * battles the team has already cleared ("8–14") and opens the depth editor. Stepper clicks show at
 * once and are sent as one write once they settle. An incomplete team (fewer than three members)
 * warns that it needs three characters in place of the depth, and keeps Edit and Delete.
 */
export function TeamCard({
  card,
  lane,
  actions,
  lastRunClearedBattle,
}: {
  card: TeamCardViewModel
  lane: Pick<LegendaryEventLane, "unitsRestrictions" | "battleIds">
  actions: TeamCardActions
  /** What the same team cleared in the previous run; absent hides the line. */
  lastRunClearedBattle?: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  // The settled write: clearing the manual depth while an estimate exists is Use estimate.
  const commitDepth = (next: number | null) => {
    if (next === null && card.estimate) {
      actions.onUseEstimate(card.estimate.depth)
      return
    }
    actions.onDepthChange(
      next,
      depthEstimateContext(card.estimate, {
        fromEstimate: editStartsFromEstimate(
          card.expectedBattleClears,
          card.estimate
        ),
        teamPower: card.teamPower,
        memberCount: card.memberCount,
        unitIds: card.team.memberUnitIds,
        objectiveIndexes: card.team.objectiveIndexes,
        memberPowers: card.memberPowers,
        source: "card",
      })
    )
  }
  const [depth, setDepth] = useDebouncedCommit(
    card.expectedBattleClears,
    commitDepth
  )
  const [editing, setEditing] = useState(false)
  const bar = teamDepthBar(card, lane.battleIds.length)

  return (
    <li
      className="@container/card flex min-w-0 scroll-mt-[calc(var(--mobile-sticky-top)+var(--le-tabs-h,3.625rem)+var(--le-lanes-h,3rem)+0.5rem)] flex-col gap-2 rounded-xl border bg-card p-3 md:scroll-mt-4"
      data-team={card.id}
      data-testid="legendary-event-team-card"
    >
      {/* The restrictions sit beside the name. A narrow card (phones, three lanes on a laptop)
          shows only the covered ones there, and Details lists the rest (LE audit 3, T6). */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <h3 className="min-w-0 font-semibold" data-testid="team-card-name">
            <TruncatedText>{card.name}</TruncatedText>
          </h3>
          {card.memberCount < FULL_TEAM ? (
            <Badge
              className="text-muted-foreground tabular-nums"
              data-testid="team-card-count"
              variant="outline"
            >
              {t("teams.partialBadge", {
                members: card.memberCount,
                max: FULL_TEAM,
              })}
            </Badge>
          ) : null}
        </span>
        <CoverageStrip
          card={card}
          format={(value) => number.format(value)}
          lane={lane}
        />
        {card.incomplete ? null : (
          <DepthPill
            bar={bar}
            name={card.name}
            onOpen={() => setEditing(true)}
          />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={t("teams.menu.label", { name: card.name })}
              data-testid="team-card-menu"
              size="icon-sm"
              variant="ghost"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              data-testid="team-card-edit"
              onSelect={actions.onEdit}
            >
              <Pencil />
              {t("teams.menu.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              data-testid="team-card-delete"
              onSelect={actions.onDelete}
              variant="destructive"
            >
              <Trash2 />
              {t("teams.menu.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Five across, one equal cell each (and the reserve as a sixth), so teams scan down
          by position (feedback Dec 9); at most 8rem a cell, so a wide card keeps compact chips. */}
      <ul
        aria-label={t("teams.members")}
        className={cn(
          "grid min-w-0 items-start gap-1",
          card.reserve
            ? "grid-cols-[repeat(6,minmax(0,8rem))]"
            : "grid-cols-[repeat(5,minmax(0,8rem))]"
        )}
        data-testid="team-card-members"
      >
        {card.members.map((member) => (
          <MemberPortrait key={member.unitId} member={member} />
        ))}
        {card.reserve ? (
          <MemberPortrait
            member={card.reserve}
            reserveLabel={t("teams.reserve")}
          />
        ) : null}
      </ul>

      {card.incomplete ? (
        <span
          className="flex items-center gap-1.5 text-xs font-medium text-destructive"
          data-testid="team-card-incomplete"
        >
          <TriangleAlert aria-hidden className="size-icon-sm shrink-0" />
          {t("teams.incomplete", { min: MIN_TEAM_MEMBERS })}
        </span>
      ) : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <TeamDepthBar bar={bar} />
          <DepthSummary
            bar={bar}
            pointsLeft={card.pointsLeft}
            format={(value) => number.format(value)}
          />
          {/* Mounted with the card, so a run of stepper clicks survives closing it. */}
          <ClearDepthEditor
            battleCount={lane.battleIds.length}
            cleared={card.clearedBattles}
            data-testid="team-card-depth"
            estimate={card.estimate}
            lockedMemberCount={card.lockedMemberCount}
            onChange={setDepth}
            onOpenChange={setEditing}
            open={editing}
            title={t("teams.depthEditor.title", { name: card.name })}
            value={depth}
          />
        </div>
      )}

      <details className="group text-sm" data-testid="team-card-details">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-xs text-muted-foreground select-none hover:text-foreground">
          <ChevronRight
            aria-hidden
            className="size-icon-sm transition-transform group-open:rotate-90"
          />
          {t("teams.details")}
        </summary>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-medium tabular-nums">
          <TeamPower card={card} format={(value) => number.format(value)} />
          {lastRunClearedBattle === undefined ? null : (
            <span
              className="text-xs font-normal text-muted-foreground"
              data-testid="team-card-last-run"
            >
              {lastRunClearedBattle > 0
                ? t("teams.lastRun", { battle: lastRunClearedBattle })
                : t("teams.lastRunNone")}
            </span>
          )}
        </div>
      </details>
    </li>
  )
}

/** The lane's objectives as a fixed strip of icons, each with its points: bright when the team
 *  covers it (stored and met by the members), struck through once cleared through the team's
 *  depth, and faint when the team does not cover it, so teams scan down by column. */
function CoverageStrip({
  card,
  lane,
  format,
}: {
  card: TeamCardViewModel
  lane: Pick<LegendaryEventLane, "unitsRestrictions">
  format: (value: number) => string
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const coverageByIndex = new Map(
    card.coverage.map((entry) => [entry.index, entry])
  )
  const objectives = lane.unitsRestrictions.toSorted(
    (a, b) => a.index - b.index
  )
  return (
    <ul
      aria-label={t("teams.objectives")}
      className="flex min-w-0 shrink-0 items-center justify-end gap-1"
      data-testid="team-card-objectives"
    >
      {objectives.map((objective) => {
        const { label, icon } = objectiveLabel(objective)
        const entry = coverageByIndex.get(objective.index)
        // A stored objective the members don't meet shows as not covered, never as the team's
        // (feedback Dec 9).
        if (!entry?.derived)
          return (
            <Tooltip key={objective.index}>
              <TooltipTrigger asChild>
                <li
                  className="hidden w-9 min-w-0 shrink flex-col items-center opacity-25 @min-[28rem]/card:flex"
                  data-testid="team-card-objective-slot"
                >
                  <ObjectiveIcon icon={icon} muted />
                  <span aria-hidden="true" className="text-xs/3">
                    &nbsp;
                  </span>
                  <span className="sr-only">
                    {t("teams.objectiveUncovered", { objective: label })}
                  </span>
                </li>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          )
        const cleared = entry.clearedThrough
        const clearedLabel =
          cleared && card.displayedDepth !== null
            ? t("teams.clearedThrough", { battle: card.displayedDepth })
            : undefined
        return (
          <Tooltip key={objective.index}>
            <TooltipTrigger asChild>
              <li
                className={cn(
                  "relative flex w-9 min-w-0 shrink flex-col items-center rounded-md border border-transparent py-0.5",
                  cleared && "text-muted-foreground"
                )}
                data-cleared={cleared ? "true" : undefined}
                data-testid="team-card-objective"
              >
                <ObjectiveIcon icon={icon} muted={cleared} />
                <span
                  className={cn(
                    "text-xs/3 font-semibold tabular-nums",
                    cleared && "text-muted-foreground"
                  )}
                >
                  {format(entry.points)}
                </span>
                {cleared ? (
                  <Check
                    aria-hidden
                    className="absolute -top-1 -right-0.5 size-icon-xs text-success-foreground"
                  />
                ) : null}
                <span className="sr-only">{label}</span>
                {clearedLabel ? (
                  <span className="sr-only">{clearedLabel}</span>
                ) : null}
              </li>
            </TooltipTrigger>
            <TooltipContent>
              {[label, clearedLabel].filter(Boolean).join(" · ")}
            </TooltipContent>
          </Tooltip>
        )
      })}
    </ul>
  )
}

// Battles reached read in the one LE bar colour on every page (lane summary, progress, wizard);
// only a close battle keeps the caution tone, with its word in the hint (LE audit 3, T4).
const TONE_CLASS: Record<DepthTone, string> = {
  manual: "bg-(--event-legendary)",
  room: "bg-(--event-legendary)",
  close: "bg-(--season-fit-caution)",
  none: "bg-muted",
}

/** Diagonal gaps of the card colour across a toned segment: a close battle. */
const CLOSE_STRIPES =
  "repeating-linear-gradient(135deg, transparent 0 4px, var(--card) 4px 5.5px)"

const TONE_COLOR: Record<DepthTone, string> = {
  manual: "var(--event-legendary)",
  room: "var(--event-legendary)",
  close: "var(--season-fit-caution)",
  none: "var(--muted)",
}

/** Thin diagonal stripes of the tone across an empty segment: a stretch battle. */
function stretchStripes(tone: DepthTone): string {
  return `repeating-linear-gradient(135deg, ${TONE_COLOR[tone]} 0 1.25px, transparent 1.25px 5px)`
}

/** The range pill in the card's header (feedback Dec 10): the battles still to play, starting
 *  after the ones already cleared ("8–14"), "Cleared" once the depth is all cleared, "No depth" or
 *  "Can't clear" otherwise; in the caution tone when the team is close to the next battle. It
 *  opens the depth editor. */
function DepthPill({
  bar,
  name,
  onOpen,
}: {
  bar: DepthBar
  name: string
  onOpen: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const range = depthRange(bar)
  const text =
    range.kind === "unset"
      ? t("teams.depthBar.unsetShort")
      : range.kind === "none"
        ? t("teams.depthBar.cannotClearShort")
        : range.kind === "done"
          ? t("teams.depthBar.doneShort")
          : range.from === range.to
            ? t("teams.depthBar.rangeOne", { battle: range.to })
            : t("teams.depthBar.rangeFrom", { from: range.from, to: range.to })
  const state =
    range.kind === "unset"
      ? t("teams.depthBar.unset")
      : range.kind === "none"
        ? t("teams.depthBar.cannotClear")
        : range.kind === "done"
          ? t("teams.depthBar.doneLabel", { cleared: range.cleared })
          : t("teams.depthBar.rangeLabel", { from: range.from, to: range.to })
  return (
    <Button
      aria-label={`${t("teams.depthEditor.open", { name })}: ${state}`}
      className={cn(
        "shrink-0 rounded-full tabular-nums",
        range.kind === "range" &&
          (bar.tone === "close"
            ? "border-transparent bg-(--season-fit-caution)/20"
            : "border-transparent bg-(--event-legendary)/20"),
        range.kind !== "range" && "text-muted-foreground"
      )}
      data-testid="team-card-depth-headline"
      onClick={onOpen}
      size="sm"
      type="button"
      variant="outline"
    >
      {text}
      <Pencil aria-hidden="true" />
    </Button>
  )
}

/** The depth's one summary line under the bar ("1–7 cleared · safe to 12 · 13–14 likely · 112
 *  pts left"), so the bar reads without a hover. */
function DepthSummary({
  bar,
  pointsLeft,
  format,
}: {
  bar: DepthBar
  pointsLeft: number | null
  format: (value: number) => string
}) {
  const { t } = useTranslation("legendaryEvents")
  const text = depthSummaryText(bar, pointsLeft, format, t)
  return (
    <p
      className="text-xs text-muted-foreground tabular-nums"
      data-testid="team-card-depth-summary"
    >
      {text}
    </p>
  )
}

function depthSummaryText(
  bar: DepthBar,
  pointsLeft: number | null,
  format: (value: number) => string,
  t: TFunction<"legendaryEvents">
): string {
  const parts = depthSummaryClauses(bar).map(({ key, values }) =>
    t(`teams.depthBar.summary.${key}`, values)
  )
  if (pointsLeft !== null && pointsLeft > 0)
    parts.push(
      t("teams.depthBar.summary.pointsLeft", { points: format(pointsLeft) })
    )
  return parts.join(" · ")
}

/** Grey for battles already cleared (feedback Dec 10). */
const CLEARED_CLASS = "bg-muted-foreground/45"

/** The team's depth as one segment per lane battle: grey through the battles already cleared,
 *  then filled through the depth and toned by where it comes from (see `teamDepthBar`); the
 *  summary line under it says the same in words. */
function TeamDepthBar({ bar }: { bar: DepthBar }) {
  const { t } = useTranslation("legendaryEvents")
  const summary = depthSummaryText(bar, null, String, t)
  return (
    <span
      aria-label={summary}
      className="flex h-2 min-w-16 gap-px"
      data-testid="team-card-depth-bar"
      data-tone={bar.tone}
      role="img"
    >
      {Array.from({ length: bar.total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-full flex-1 first:rounded-l-full last:rounded-r-full",
            index < bar.cleared
              ? CLEARED_CLASS
              : index < bar.filled
                ? TONE_CLASS[bar.tone]
                : "bg-muted"
          )}
          // Sure battles are solid; close ones (past sure, within the depth) are striped with
          // gaps, and stretch ones (past the depth) are empty with thin stripes of the tone.
          style={
            index < bar.cleared
              ? undefined
              : index >= bar.sure && index < bar.filled
                ? { backgroundImage: CLOSE_STRIPES }
                : index >= bar.filled && index < bar.stretch
                  ? { backgroundImage: stretchStripes(bar.tone) }
                  : undefined
          }
          data-band={
            index < bar.cleared
              ? "cleared"
              : index < bar.sure
                ? "sure"
                : index < bar.filled
                  ? "close"
                  : index < bar.stretch
                    ? "stretch"
                    : undefined
          }
        />
      ))}
    </span>
  )
}

/** A team member (or the reserve, dashed and labelled) as a unit card that opens its details. */
function MemberPortrait({
  member,
  reserveLabel,
}: {
  member: EventUnitChipData
  reserveLabel?: string
}) {
  return (
    <li
      // The reserve keeps the sixth column on a partial team too, so teams scan down by position.
      className={cn(
        "flex min-w-0 flex-col items-center",
        reserveLabel && "col-start-6"
      )}
      data-reserve={reserveLabel ? "true" : undefined}
      data-testid="team-card-member"
      data-unit={member.unitId}
    >
      <EventUnitChip
        card
        className={cn(
          reserveLabel && "border border-dashed border-muted-foreground/60"
        )}
        focusable
        unit={member}
      />
      {reserveLabel ? (
        <span className="text-xs text-muted-foreground">{reserveLabel}</span>
      ) : null}
    </li>
  )
}
