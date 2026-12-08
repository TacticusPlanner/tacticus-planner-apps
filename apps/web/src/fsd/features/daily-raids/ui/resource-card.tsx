import { useTranslation } from "react-i18next"
import { characterIcon, mowIcon } from "@workspace/game-catalog"
import type { BattleId } from "@workspace/game-domain"
import { Card, CardContent } from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"

import { goalTypeIcon } from "@/entities/goal"
import type { RaidBreakdownEntry } from "@/entities/goal-farming"
import type {
  DailyRaidGoalViewModel,
  DailyRaidLocationViewModel,
  DailyRaidResourceProgress,
  DailyRaidResourceVisual,
} from "../model/daily-raids.domain"
import { visibleLocationEntries } from "../model/location-visibility"
import { CheaperThanEliteBadge } from "./cheaper-than-elite-badge"
import { CantRaidMenu, ManualBattleBadge } from "./manual-battle"
import {
  materialNeed,
  plannedRaidNeedForEntry,
} from "../model/planned-raid-need"
import { PlannedRaidNeedBadge } from "./planned-raid-need-badge"
import { RaidLocationName } from "./raid-location-name"
import type { RaidLocationTarget } from "./raid-location-name"
import { ResourceIcon, ResourceIconWithTooltip } from "./resource-icon"
import {
  CompactProgression,
  EntityIcon,
  LocationChips,
  RankBadge,
} from "@/shared/ui"
import type { EntityIconSize } from "@/shared/ui"

/** A goal's target, icon-led: Rank goals pair the goal-type icon with the rank icon (its name in a
 * tooltip), Ascension goals with the compact progression; every other kind pairs its goal-type icon
 * with the existing text label, matching the Create Goal sheet's goal-type picker treatment. */
export function GoalTargetBadge({ goal }: { goal: DailyRaidGoalViewModel }) {
  if (goal.goalKind === "Rank" && goal.targetRank) {
    return (
      <span className="inline-flex items-center gap-1">
        <EntityIcon
          size="icon"
          alt=""
          className="shrink-0"
          src={goalTypeIcon(goal.goalKind, goal.unitType)}
        />
        <RankBadge rank={goal.targetRank} showLabel={false} tooltip />
      </span>
    )
  }
  if (goal.goalKind === "Ascension" && goal.targetProgression) {
    return (
      <span className="inline-flex items-center gap-1">
        <EntityIcon
          size="icon"
          alt=""
          className="shrink-0"
          src={goalTypeIcon(goal.goalKind, goal.unitType)}
        />
        <CompactProgression value={goal.targetProgression} />
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1">
      <EntityIcon
        size="icon"
        alt=""
        className="shrink-0"
        src={goalTypeIcon(goal.goalKind, goal.unitType)}
      />
      {goal.targetLabel}
    </span>
  )
}

export function ResourceCard({
  onCantRaid,
  onShowLocation,
  attemptsLeftByBattle,
  attemptsUsedByBattle,
  emphasis,
  goal,
  label,
  locationsByBattleId,
  progress,
  resourceEntries,
  resourceId,
  visual,
}: {
  /** Opens the battle progress dialog for a planned location (Today's plan only). */
  onCantRaid?: (battleId: BattleId) => void
  /** Opens a planned location's battle and enemies (the "location" emphasis only). */
  onShowLocation?: (target: RaidLocationTarget) => void
  // Real, per-node attempts remaining today (see daily-raids-energy.ts) — the "location" emphasis
  // path de-dupes a location out of this list once it hits zero, deferring to Today's Attempts.
  attemptsLeftByBattle: ReadonlyMap<BattleId, number>
  attemptsUsedByBattle: ReadonlyMap<BattleId, number>
  emphasis: "material" | "location"
  goal: DailyRaidGoalViewModel | undefined
  label: string
  locationsByBattleId: ReadonlyMap<BattleId, DailyRaidLocationViewModel>
  progress: DailyRaidResourceProgress | undefined
  resourceEntries: RaidBreakdownEntry[]
  resourceId: string
  visual: DailyRaidResourceVisual | undefined
}) {
  const { t } = useTranslation("dailies")

  if (emphasis === "location") {
    // A location with zero real attempts left today moves to Today's Attempts instead of listing
    // here — once every location for this entry is spent, the whole card is omitted (nothing left
    // to raid). Missing real data (e.g. an event-campaign node) is treated as "not exhausted"
    // rather than guessed at.
    const visibleEntries = visibleLocationEntries(
      resourceEntries,
      attemptsLeftByBattle
    )
    if (visibleEntries.length === 0) return null
    const need = materialNeed(resourceEntries)

    return (
      <Card
        className="gap-0 py-2 md:py-3"
        data-testid={`raid-card-${resourceEntries[0]?.goalId}-${resourceId}`}
        size="sm"
      >
        <CardContent className="flex min-w-0 items-start gap-2 px-3 md:px-4">
          {goal ? (
            <UnitIcon goal={goal} />
          ) : (
            <div className="flex shrink-0 flex-col items-center gap-0.5">
              <ResourceIconWithTooltip
                label={label}
                resourceId={resourceId}
                visual={visual}
              />
              {progress ? (
                <ResourceProgress progress={progress} standalone />
              ) : null}
              <span className="sr-only">{label}</span>
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1.5">
            {goal ? (
              <div className="leading-tight">
                <h3 className="truncate font-semibold">{goal.unitLabel}</h3>
                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <GoalTargetBadge goal={goal} />
                  {progress ? <ResourceProgress progress={progress} /> : null}
                </p>
                <span className="sr-only">{label}</span>
              </div>
            ) : null}
            <div className="space-y-1.5">
              {visibleEntries.map((entry) => {
                const location = locationsByBattleId.get(entry.battleId)
                return (
                  <div
                    key={entry.battleId}
                    className="flex items-center gap-2 rounded-lg border px-2 py-1.5"
                    data-testid={`raid-location-${entry.battleId}`}
                  >
                    {location?.icon !== undefined ? (
                      <EntityIcon
                        size="icon"
                        alt=""
                        className="shrink-0"
                        src={location.icon}
                      />
                    ) : null}
                    {/* Name takes the full row width with the badges below it (same on mobile
                        and desktop), so a long campaign name never wraps mid-word beside them. */}
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                      <div className="min-w-0 basis-full">
                        <RaidLocationName
                          battleId={entry.battleId}
                          fallbackLabel={entry.battleId}
                          location={location}
                          onShow={onShowLocation}
                        />
                      </div>
                      {location?.manual ? <ManualBattleBadge /> : null}
                      <CheaperThanEliteBadge
                        battleId={entry.battleId}
                        resourceId={resourceId}
                      />
                      {/* The card's owned/target count already says what is needed. */}
                      {progress ? null : (
                        <PlannedRaidNeedBadge
                          compact
                          need={plannedRaidNeedForEntry(entry, need)}
                        />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card
      className="gap-0 py-2 md:py-3"
      data-testid={`raid-card-${resourceEntries[0]?.goalId}-${resourceId}`}
      size="sm"
    >
      <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 px-3 md:gap-3 md:px-4">
        {goal ? (
          <UnitIcon goal={goal} />
        ) : (
          <ResourceIcon label={label} visual={visual} />
        )}
        <div className="min-w-0 space-y-1.5">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0 leading-tight">
              {goal ? (
                <>
                  <h3 className="truncate font-semibold">{goal.unitLabel}</h3>
                  <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <GoalTargetBadge goal={goal} />
                    {progress ? <ResourceProgress progress={progress} /> : null}
                  </p>
                  <span className="sr-only">{label}</span>
                </>
              ) : (
                <span className="truncate font-medium">{label}</span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {resourceEntries[0] && !progress ? (
                <PlannedRaidNeedBadge
                  need={plannedRaidNeedForEntry(
                    resourceEntries[0],
                    materialNeed(resourceEntries)
                  )}
                />
              ) : null}
              {onCantRaid ? (
                <CantRaidMenu
                  battleIds={resourceEntries.map((entry) => entry.battleId)}
                  locationsByBattleId={locationsByBattleId}
                  onCantRaid={onCantRaid}
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!goal && progress ? (
              <ResourceProgress progress={progress} standalone />
            ) : null}
            <LocationChips
              locations={resourceEntries.map((entry) => {
                const location = locationsByBattleId.get(entry.battleId)
                const fullyRaided =
                  attemptsUsedByBattle.get(entry.battleId) ===
                  entry.dailyAttempts
                return {
                  id: `${entry.battleId}-${entry.raidsPerformed}`,
                  icon: location?.icon,
                  label: location?.shortLabel ?? entry.battleId,
                  trailing: location?.manual ? (
                    <ManualBattleBadge className="ml-0.5" compact />
                  ) : undefined,
                  variant: fullyRaided
                    ? ("secondary" as const)
                    : ("outline" as const),
                }
              })}
            />
            {resourceEntries.some(
              (entry) =>
                attemptsUsedByBattle.get(entry.battleId) === entry.dailyAttempts
            ) ? (
              <span className="sr-only">{t("schedule.fullyRaided")}</span>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ResourceProgress({
  progress,
  standalone = false,
}: {
  progress: DailyRaidResourceProgress
  standalone?: boolean
}) {
  const { t } = useTranslation("dailies")
  const value = `${progress.owned} / ${progress.target}`

  return (
    <strong
      aria-label={t("schedule.progress", progress)}
      className={cn("font-semibold tabular-nums", standalone && "text-xs")}
    >
      {standalone ? value : ` · ${value}`}
    </strong>
  )
}

export function UnitIcon({
  size = "portrait-sm",
  className,
  goal,
}: {
  size?: EntityIconSize
  className?: string
  goal: DailyRaidGoalViewModel
}) {
  return (
    <EntityIcon
      size={size}
      alt={goal.unitLabel}
      className={cn("shrink-0", className)}
      src={
        goal.unitType === "Mow"
          ? mowIcon(goal.unitId)
          : characterIcon(goal.unitId)
      }
    />
  )
}
