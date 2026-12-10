import { useState } from "react"
import type { CSSProperties } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import {
  Check,
  MoreHorizontal,
  Pencil,
  Star,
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

import {
  depthClauseMarker,
  depthRange,
  depthSegmentBand,
  depthSegmentHint,
  depthSummaryClauses,
  teamDepthBar,
} from "../../../model/legendary-event/teams/team-depth-bar"
import type {
  DepthBar,
  DepthClauseMarker,
  DepthSegmentBand,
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
 * lane's battles (the ones already cleared in grey, a hint per battle on hover) with one summary
 * line under it, and what the same team cleared last run. The range pill starts after the battles
 * the team has already cleared ("8–14") and opens the depth editor: a sheet on a phone, a panel
 * above the members on desktop (feedback Dec 10). Stepper clicks show at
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
      {/* The objectives the team covers sit beside the name (LE audit 3, T6). */}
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
            editing={editing}
            name={card.name}
            onOpen={() => setEditing((open) => !open)}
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

      {card.incomplete ? null : (
        // In place above the members on desktop, a sheet on a phone; the depth state lives in
        // the card, so a run of stepper clicks survives closing it.
        <ClearDepthEditor
          battleCount={lane.battleIds.length}
          cleared={card.clearedBattles}
          data-testid="team-card-depth"
          estimate={card.estimate}
          inline
          lockedMemberCount={card.lockedMemberCount}
          onChange={setDepth}
          onOpenChange={setEditing}
          open={editing}
          title={t("teams.depthEditor.title", { name: card.name })}
          value={depth}
        />
      )}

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
        </div>
      )}
      {lastRunClearedBattle === undefined ? null : (
        <p
          className="text-xs text-muted-foreground"
          data-testid="team-card-last-run"
        >
          {lastRunClearedBattle > 0
            ? t("teams.lastRun", { battle: lastRunClearedBattle })
            : t("teams.lastRunNone")}
        </p>
      )}
    </li>
  )
}

/** The objectives the team covers (stored and met by the members) as icons with their points, in
 *  lane order, checked once cleared through the team's depth. */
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
        // Only the objectives the team covers show: a stored one the members don't meet is left
        // out, and so are the ones it doesn't cover (feedback Dec 10: faint icons read as noise).
        if (!entry?.derived) return null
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
  editing,
  name,
  onOpen,
}: {
  bar: DepthBar
  editing: boolean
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
      aria-expanded={editing}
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

/** The depth's summary under the bar (feedback Dec 10, option C): each clause led by the swatch
 *  of the bar band it describes ("1–7 cleared", "safe to 12", "13–14 likely", "up to 14 at
 *  best"), a close next battle by the warning icon, and the points left on the right, so the line
 *  reads against the bar at a glance. */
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
  const clauses = depthSummaryClauses(bar)
  const showPoints = pointsLeft !== null && pointsLeft > 0
  return (
    <p
      className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-muted-foreground tabular-nums"
      data-testid="team-card-depth-summary"
    >
      {clauses.map(({ key, values }, index) => (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap",
            (key === "sure" || key === "manual" || key === "clears") &&
              "text-foreground",
            key === "close" && "text-(--season-fit-caution)"
          )}
          data-clause={key}
          key={key}
        >
          {/* Read as one line by screen readers and in tests. */}
          {index > 0 ? <span className="sr-only"> · </span> : null}
          <ClauseMarker marker={depthClauseMarker(key)} tone={bar.tone} />
          {t(`teams.depthBar.summary.${key}`, values)}
        </span>
      ))}
      {showPoints ? (
        <span
          className="ml-auto inline-flex items-center gap-1 font-medium whitespace-nowrap text-foreground"
          data-clause="pointsLeft"
        >
          {clauses.length > 0 ? <span className="sr-only"> · </span> : null}
          <Star aria-hidden className="size-icon-xs text-(--chart-2)" />
          {t("teams.depthBar.summary.pointsLeft", {
            points: format(pointsLeft),
          })}
        </span>
      ) : null}
    </p>
  )
}

/** A clause's lead: a small swatch drawn like its bar band, or the warning icon. */
function ClauseMarker({
  marker,
  tone,
}: {
  marker: DepthClauseMarker
  tone: DepthTone
}) {
  if (marker === null) return null
  if (marker === "close")
    return <TriangleAlert aria-hidden className="size-icon-xs shrink-0" />
  return (
    <span
      aria-hidden
      className={cn(
        "h-2 w-3.5 shrink-0 rounded-xs",
        marker === "stretch" ? "bg-muted" : segmentClass(marker, tone)
      )}
      data-swatch={marker}
      style={segmentStyle(marker, tone)}
    />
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

function segmentClass(band: DepthSegmentBand, tone: DepthTone): string {
  if (band === "cleared") return CLEARED_CLASS
  if (band === "sure" || band === "likely") return TONE_CLASS[tone]
  return "bg-muted group-hover/segment:bg-muted-foreground/25"
}

/** Sure battles are solid; close ones (past sure, within the depth) are striped with gaps, and
 *  stretch ones (past the depth) are empty with thin stripes of the tone. */
function segmentStyle(
  band: DepthSegmentBand,
  tone: DepthTone
): CSSProperties | undefined {
  if (band === "likely") return { backgroundImage: CLOSE_STRIPES }
  if (band === "stretch") return { backgroundImage: stretchStripes(tone) }
  return undefined
}

/** The team's depth as one segment per lane battle: grey through the battles already cleared,
 *  then filled through the depth and toned by where it comes from (see `teamDepthBar`); the
 *  summary line under it says the same in words. On desktop a segment lifts on hover and names
 *  its battle and what the bar says about it (feedback Dec 10). */
function TeamDepthBar({ bar }: { bar: DepthBar }) {
  const { t } = useTranslation("legendaryEvents")
  const summary = depthSummaryText(bar, null, String, t)
  return (
    <span
      aria-label={summary}
      // A taller strip than the bar, so a battle is easy to hover.
      className="flex h-4 min-w-16 items-center gap-px"
      data-testid="team-card-depth-bar"
      data-tone={bar.tone}
      role="img"
    >
      {Array.from({ length: bar.total }, (_, index) => {
        const band = depthSegmentBand(bar, index)
        return (
          <Tooltip key={index}>
            <TooltipTrigger asChild>
              <span
                className="group/segment flex h-full flex-1 items-center"
                data-testid="team-card-depth-segment"
              >
                <span
                  className={cn(
                    "h-2 w-full transition-[height] group-first/segment:rounded-l-full group-last/segment:rounded-r-full group-hover/segment:h-3.5 group-hover/segment:rounded-sm",
                    segmentClass(band, bar.tone)
                  )}
                  style={segmentStyle(band, bar.tone)}
                  data-band={band === "open" ? undefined : band}
                />
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {t("teams.depthBar.segment.battle", { battle: index + 1 })}
              {" · "}
              {t(`teams.depthBar.segment.${depthSegmentHint(bar, index)}`)}
            </TooltipContent>
          </Tooltip>
        )
      })}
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
