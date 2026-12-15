import { useTranslation } from "react-i18next"
import { ListChecks } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { EventUnitChip, useMissionLabel } from "@/entities/legendary-event"
import type { EventUnitChipData } from "@/entities/legendary-event"
import { EntityIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { MissionGain } from "../lib/mission-gains"
import type { TeamClearDepth } from "../lib/token-plan-view"

/**
 * A token's missions behind an icon button with their count: the popover lists each mission it
 * progresses with "+X" (what the play adds, "~" when estimated), and marks the ones it finishes.
 * Nothing when the token progresses none.
 */
export function TokenMissionsPopover({
  gains,
  testId,
}: {
  gains: readonly MissionGain[]
  testId: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const missionLabel = useMissionLabel()
  if (gains.length === 0) return null
  const label = t("tokenPlan.nextToken.missions.button", {
    count: gains.length,
  })
  return (
    <Popover>
      <Tooltip>
        <PopoverTrigger asChild>
          <TooltipTrigger asChild disableTouchToggle>
            <Button
              aria-label={label}
              className="h-7 gap-1 px-2 tabular-nums"
              data-testid={testId}
              size="sm"
              type="button"
              variant="outline"
            >
              <ListChecks aria-hidden="true" className="size-icon-sm" />
              {number.format(gains.length)}
            </Button>
          </TooltipTrigger>
        </PopoverTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        className="gap-2"
        data-testid={`${testId}-popover`}
      >
        <PopoverTitle>
          {t("tokenPlan.nextToken.missions.progresses")}
        </PopoverTitle>
        <ul className="flex flex-col gap-1 text-xs">
          {gains.map((gain) => {
            const mission = missionLabel(gain.ref.mission)
            const name =
              gain.ref.track === "premium"
                ? t("tokenPlan.nextToken.missions.premium", { mission })
                : mission
            return (
              <li
                className="flex items-baseline justify-between gap-3"
                data-completes={gain.completes ? "true" : undefined}
                data-testid={`${testId}-mission`}
                data-track={gain.ref.track}
                key={`${gain.ref.track}${gain.ref.mission.index}`}
              >
                <span className="min-w-0">{name}</span>
                <span
                  className={cn(
                    "shrink-0 font-semibold text-primary tabular-nums",
                    gain.amount === 0 &&
                      (gain.waves ?? 0) === 0 &&
                      "text-muted-foreground"
                  )}
                  data-testid={`${testId}-gain`}
                >
                  {gain.amount > 0
                    ? `${gain.estimate ? "~" : ""}+${number.format(gain.amount)}`
                    : gain.waves !== undefined && gain.waves > 0
                      ? t("tokenPlan.nextToken.missions.gainWaves", {
                          waves: number.format(gain.waves),
                        })
                      : t("tokenPlan.nextToken.missions.uncounted")}
                  {gain.completes
                    ? ` · ${t("tokenPlan.nextToken.missions.finishes")}`
                    : ""}
                </span>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/** The team button's portrait step and overlap: a team stack in a row (the Token plan, Up next;
 *  `xsTight` overlaps more, for Up next's narrow phone cell), or the Next token card's larger stack
 *  (ui-style-guide game icon sizes). */
const TEAM_PORTRAITS = {
  xs: { portrait: "size-portrait-xs", overlap: "-space-x-2" },
  xsTight: { portrait: "size-portrait-xs", overlap: "-space-x-3" },
  sm: { portrait: "size-portrait-sm", overlap: "-space-x-3" },
} as const

/** A token's team behind an icon button: the popover shows its clear depth (the battles it
 *  reaches, marked as the estimate or set by you) and its units as the Teams view's chips (rank,
 *  rarity, ability levels). */
export function TokenTeamPopover({
  teamName,
  members,
  depth,
  testId,
  size = "xs",
}: {
  teamName: string
  members: readonly EventUnitChipData[]
  depth?: TeamClearDepth
  testId: string
  /** The portraits' step: `xs` (32px) in a row (`xsTight` overlapping more), `sm` (40px) on the
   *  Next token card. */
  size?: keyof typeof TEAM_PORTRAITS
}) {
  const { t } = useTranslation("legendaryEvents")
  if (members.length === 0) return null
  const label = t("tokenPlan.nextToken.team", { team: teamName })
  return (
    <Popover>
      <Tooltip>
        <PopoverTrigger asChild>
          <TooltipTrigger asChild disableTouchToggle>
            <Button
              aria-label={label}
              className="h-auto rounded-full p-1"
              data-testid={testId}
              size="sm"
              type="button"
              variant="ghost"
            >
              <span
                aria-hidden="true"
                className={cn("flex", TEAM_PORTRAITS[size].overlap)}
              >
                {members.map((unit) => (
                  <span
                    className={cn(
                      "shrink-0 overflow-hidden rounded-full bg-muted ring-2 ring-card",
                      TEAM_PORTRAITS[size].portrait
                    )}
                    data-testid={`${testId}-portrait`}
                    data-unit={unit.unitId}
                    key={unit.unitId}
                  >
                    <EntityIcon
                      alt=""
                      className="size-full object-cover"
                      src={characterIcon(unit.unitId as UnitId)}
                    />
                  </span>
                ))}
              </span>
            </Button>
          </TooltipTrigger>
        </PopoverTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        className="w-80 max-w-[calc(100vw-2rem)] gap-2"
        data-testid={`${testId}-popover`}
      >
        <PopoverTitle>{teamName}</PopoverTitle>
        {depth ? <TeamDepthLine depth={depth} testId={testId} /> : null}
        <ul
          aria-label={t("tokenPlan.nextToken.members")}
          className="flex flex-wrap gap-1"
        >
          {members.map((unit) => (
            <li
              data-testid="next-token-member"
              data-unit={unit.unitId}
              key={unit.unitId}
            >
              <EventUnitChip unit={unit} />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/** The team's clear depth in its popover, worded as the team card's depth bar. */
function TeamDepthLine({
  depth,
  testId,
}: {
  depth: TeamClearDepth
  testId: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const text =
    depth.depth === null
      ? t("teams.depthBar.unset")
      : depth.depth <= 0
        ? t("teams.depthBar.cannotClear")
        : t("teams.depthBar.label", {
            depth: Math.min(depth.depth, depth.total),
            total: depth.total,
          })
  return (
    <p className="text-xs" data-testid={`${testId}-depth`}>
      {text}
      {depth.depth === null ? null : (
        <span className="text-muted-foreground">
          {" · "}
          {depth.estimated
            ? t("tokenPlan.nextToken.depth.estimated")
            : t("tokenPlan.nextToken.depth.manual")}
        </span>
      )}
    </p>
  )
}
