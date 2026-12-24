import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { BattleId } from "@workspace/game-domain"

import type { RaidBreakdownEntry } from "@/entities/goal-farming"
import { ProjectColorDot } from "@/entities/project"
import { TruncatedText } from "@/shared/ui"

import { dailyRaidResourceKey } from "../model/daily-raids.domain"
import type {
  DailyRaidGoalViewModel,
  DailyRaidLocationViewModel,
  DailyRaidPool,
  DailyRaidResourceProgress,
  DailyRaidResourceUrgency,
  DailyRaidResourceVisual,
} from "../model/daily-raids.domain"
import {
  clusterByCampaign,
  upgradeCampaignKey,
} from "../model/campaign-clustering"
import { groupScheduleByCampaign } from "../model/campaign-groups"
import { isLocationVisible } from "../model/location-visibility"
import { useRaidGrouping } from "../model/raid-grouping/use-raid-grouping"
import { raritySortRank, sortRaidResources } from "../model/raid-sort/raid-sort"
import { useRaidSort } from "../model/raid-sort/use-raid-sort"
import { CampaignGroup } from "./campaign-group"
import type { RaidLocationTarget } from "./raid-location-name"
import { GoalTargetBadge, ResourceCard, UnitIcon } from "./resource-card"
import { ScheduleLocationRow } from "./schedule-location-row"

// Stable default so callers that never use "location" emphasis (Raids Plan) don't need to pass
// this prop, and don't allocate a new Map identity on every render.
const NO_ATTEMPTS_LEFT_DATA: ReadonlyMap<BattleId, number> = new Map()
const NO_POOLS: ReadonlyMap<string, DailyRaidPool> = new Map()
const NO_RESOURCE_URGENCY_DATA: ReadonlyMap<string, DailyRaidResourceUrgency> =
  new Map()

type GoalGroup = RaidGroup

export function RaidSchedule({
  entries,
  bonusEntries,
  bonusLabel,
  bonusFooter,
  attemptsLeftByBattle = NO_ATTEMPTS_LEFT_DATA,
  attemptsUsedByBattle,
  goalsById,
  locationsByBattleId,
  resourceLabels,
  resourceProgress,
  resourceUrgencyByGoalAndResource = NO_RESOURCE_URGENCY_DATA,
  resourceVisuals,
  poolsByGoalId = NO_POOLS,
  emphasis = "material",
  onCantRaid,
  onShowLocation,
  grouping = "goal",
  testId,
}: {
  entries: RaidBreakdownEntry[]
  // Bonus Raids continues the same flow as `entries` instead of starting its own container below.
  // `bonusLabel` is rendered *inside* the first bonus group's own section (not as a separate flow
  // item) so the heading stays with the content it introduces; `bonusFooter` (e.g. a "Show more"
  // control) is likewise rendered inside the last bonus group's section.
  bonusEntries?: RaidBreakdownEntry[]
  bonusLabel?: string
  bonusFooter?: ReactNode
  attemptsLeftByBattle?: ReadonlyMap<BattleId, number>
  attemptsUsedByBattle: ReadonlyMap<BattleId, number>
  goalsById: ReadonlyMap<string, DailyRaidGoalViewModel>
  locationsByBattleId: ReadonlyMap<BattleId, DailyRaidLocationViewModel>
  resourceLabels: ReadonlyMap<string, string>
  resourceProgress: ReadonlyMap<string, DailyRaidResourceProgress>
  resourceUrgencyByGoalAndResource?: ReadonlyMap<
    string,
    DailyRaidResourceUrgency
  >
  resourceVisuals: ReadonlyMap<string, DailyRaidResourceVisual>
  /** The block each goal is farmed in: a block is one group, headed by its project. */
  poolsByGoalId?: ReadonlyMap<string, DailyRaidPool>
  emphasis?: "material" | "location"
  /** Offers "Can't raid this?" on each card, opening the battle progress dialog. */
  onCantRaid?: (battleId: BattleId) => void
  /** Makes each location's name open its battle and enemies ("location" emphasis). */
  onShowLocation?: (target: RaidLocationTarget) => void
  // "combined" (Today's Combine goals): one list with no goal headers, in the entries' own order,
  // with `resourceProgress` keyed by resource alone.
  grouping?: "goal" | "combined"
  testId: string
}) {
  const [raidGrouping] = useRaidGrouping()
  // The location lists (Today, Bonus Raids) follow the grouping picked on Dailies > Raids: one card
  // per upgrade, or one group per campaign. The material lists (Raids Plan) are always by upgrade.
  const byCampaign = emphasis === "location" && raidGrouping === "campaign"
  // Today and Bonus Raids also follow the Sort picked there; the Raids Plan keeps the plan's order.
  const [pickedSort] = useRaidSort()
  const sort = emphasis === "location" ? pickedSort : "time"
  const rankOf = (resourceId: string) =>
    sort === "rarity" ? raritySortRank(resourceVisuals.get(resourceId)) : 0
  const group = (groupedEntries: RaidBreakdownEntry[]) =>
    (grouping === "combined"
      ? combineEntries(groupedEntries)
      : groupEntries(
          groupedEntries,
          goalsById,
          resourceUrgencyByGoalAndResource,
          locationsByBattleId,
          poolsByGoalId
        )
    ).map((goalGroup) => ({
      ...goalGroup,
      resources: sortRaidResources(goalGroup.resources, sort, (resource) =>
        rankOf(resource.resourceId)
      ),
    }))
  const grouped = group(entries)
  const bonusGrouped = bonusEntries ? group(bonusEntries) : []

  const isGroupVisible = (resources: GoalGroup["resources"]) =>
    emphasis !== "location" ||
    resources.some(({ entries: resourceEntries }) =>
      resourceEntries.some((entry) =>
        isLocationVisible(entry, attemptsLeftByBattle)
      )
    )
  const visibleBonusGrouped = bonusGrouped.filter(({ resources }) =>
    isGroupVisible(resources)
  )

  const renderGroup = (
    { goal, pool, resources }: GoalGroup,
    keyPrefix: string,
    header?: ReactNode,
    footer?: ReactNode
  ) => {
    const onlyResource = resources.length === 1 ? resources[0] : undefined
    const onlyVisual = onlyResource
      ? resourceVisuals.get(onlyResource.resourceId)
      : undefined
    // Campaign groups name no unit, so only the upgrade cards fold the goal into a shard card.
    const combinesShardIdentity =
      !byCampaign &&
      grouping === "goal" &&
      !pool &&
      onlyVisual?.kind === "shard" &&
      onlyVisual.unitId === goal.unitId
    const progressOf = (resourceId: string) =>
      pool?.resourceTotals.get(resourceId) ??
      resourceProgress.get(
        grouping === "combined"
          ? resourceId
          : dailyRaidResourceKey(goal.goalId, resourceId)
      )

    // A goal group whose every resource has been fully de-duped away (every location's real
    // attempts are exhausted) renders no cards — skip the section entirely instead of leaving an
    // empty header/grid shell.
    if (!isGroupVisible(resources)) return null

    return (
      <section
        key={`${keyPrefix}-${goal.goalId}`}
        className="space-y-2 md:space-y-3"
      >
        {header}
        {pool ? (
          <PoolHeader pool={pool} />
        ) : grouping === "goal" && !combinesShardIdentity ? (
          <GoalHeader goal={goal} />
        ) : null}
        <div
          // Never wider than the group: a dashboard track can be narrower than 20rem.
          className="grid gap-2 md:grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] md:gap-3"
          data-testid={`raid-resource-grid-${goal.goalId}`}
        >
          {byCampaign
            ? groupScheduleByCampaign(
                resources,
                (battleId) => locationsByBattleId.get(battleId)?.campaignKey,
                (entry) => isLocationVisible(entry, attemptsLeftByBattle),
                rankOf
              ).map((campaignGroup) => {
                const first = campaignGroup.items[0]
                return (
                  <CampaignGroup
                    key={campaignGroup.key}
                    className="bg-background"
                    location={
                      first
                        ? locationsByBattleId.get(first.entry.battleId)
                        : undefined
                    }
                    testId={`raid-campaign-${goal.goalId}-${campaignGroup.key}`}
                  >
                    {campaignGroup.items.map(
                      ({ resourceId, entry, resourceEntries }) => (
                        <ScheduleLocationRow
                          key={`${entry.battleId}-${resourceId}`}
                          entry={entry}
                          label={resourceLabels.get(resourceId) ?? resourceId}
                          location={locationsByBattleId.get(entry.battleId)}
                          onShowLocation={onShowLocation}
                          progress={progressOf(resourceId)}
                          resourceEntries={resourceEntries}
                          visual={resourceVisuals.get(resourceId)}
                        />
                      )
                    )}
                  </CampaignGroup>
                )
              })
            : resources.map(({ resourceId, entries: resourceEntries }) => (
                <ResourceCard
                  key={resourceId}
                  attemptsLeftByBattle={attemptsLeftByBattle}
                  attemptsUsedByBattle={attemptsUsedByBattle}
                  emphasis={emphasis}
                  onCantRaid={onCantRaid}
                  onShowLocation={onShowLocation}
                  goal={combinesShardIdentity ? goal : undefined}
                  label={resourceLabels.get(resourceId) ?? resourceId}
                  locationsByBattleId={locationsByBattleId}
                  progress={progressOf(resourceId)}
                  resourceEntries={resourceEntries}
                  resourceId={resourceId}
                  visual={resourceVisuals.get(resourceId)}
                />
              ))}
        </div>
        {footer}
      </section>
    )
  }

  return (
    // Goal groups stack full width and each group's cards fill as many 20rem columns as fit, so a
    // day with a single goal group still uses the whole width.
    <div className="flex flex-col gap-4 md:gap-5" data-testid={testId}>
      {grouped.map((group) => renderGroup(group, "today"))}
      {visibleBonusGrouped.map((group, index) =>
        renderGroup(
          group,
          "bonus",
          index === 0 ? (
            <h3
              className="mb-2 text-sm font-semibold text-muted-foreground"
              data-testid="bonus-raids-heading"
            >
              {bonusLabel}
            </h3>
          ) : undefined,
          index === visibleBonusGrouped.length - 1 ? bonusFooter : undefined
        )
      )}
      {bonusEntries &&
      bonusEntries.length > 0 &&
      visibleBonusGrouped.length === 0 ? (
        // Every bonus goal group got de-duped away (all its locations are exhausted), but the
        // heading/footer (e.g. "Show more") must still surface — there's no visible group section
        // left to attach them to, so render them as their own flow item instead of dropping them.
        <div key="bonus-raids-fallback">
          <h3
            className="mb-2 text-sm font-semibold text-muted-foreground"
            data-testid="bonus-raids-heading"
          >
            {bonusLabel}
          </h3>
          {bonusFooter}
        </div>
      ) : null}
    </div>
  )
}

function GoalHeader({ goal }: { goal: DailyRaidGoalViewModel }) {
  return (
    <div className="flex items-center gap-2 border-b pb-2">
      <UnitIcon goal={goal} />
      <div className="min-w-0 leading-tight">
        <h3 className="truncate font-semibold">{goal.unitLabel}</h3>
        <p className="truncate text-xs text-muted-foreground md:text-sm">
          <GoalTargetBadge goal={goal} />
        </p>
      </div>
    </div>
  )
}

/** A combined project's block, or the goals of a Combined account beside one. */
function PoolHeader({ pool }: { pool: DailyRaidPool }) {
  const { t } = useTranslation("dailies")
  return (
    <div className="border-b pb-2 leading-tight">
      <h3 className="flex min-w-0 items-center gap-2 font-semibold">
        {pool.project ? (
          <>
            <ProjectColorDot color={pool.project.color} />
            <TruncatedText className="min-w-0">
              {pool.project.name}
            </TruncatedText>
          </>
        ) : (
          t("today.combinedGoals")
        )}
      </h3>
      <p className="text-xs text-muted-foreground md:text-sm">
        {t("today.combinedBlock")}
      </p>
    </div>
  )
}

/** Stands in for the goal of a group that serves several. */
const combinedGroup = (
  goalId: string,
  priority: number
): DailyRaidGoalViewModel => ({
  goalId,
  priority,
  unitId: "combined" as never,
  unitType: "Character",
  unitLabel: "",
  targetLabel: "",
  goalKind: "Unlock",
})

type RaidGroup = {
  goal: DailyRaidGoalViewModel
  pool?: DailyRaidPool
  resources: { resourceId: string; entries: RaidBreakdownEntry[] }[]
}

/** Combine goals: every entry in one group, resources in the order they first appear. */
function combineEntries(entries: RaidBreakdownEntry[]): GoalGroup[] {
  const resources = new Map<string, RaidBreakdownEntry[]>()
  for (const entry of entries) {
    const resourceEntries = resources.get(entry.resourceId) ?? []
    resourceEntries.push(entry)
    resources.set(entry.resourceId, resourceEntries)
  }
  if (resources.size === 0) return []
  return [
    {
      goal: combinedGroup("combined", 0),
      resources: [...resources].map(([resourceId, resourceEntries]) => ({
        resourceId,
        entries: resourceEntries,
      })),
    },
  ]
}

function groupEntries(
  entries: RaidBreakdownEntry[],
  goalsById: ReadonlyMap<string, DailyRaidGoalViewModel>,
  resourceUrgencyByGoalAndResource: ReadonlyMap<
    string,
    DailyRaidResourceUrgency
  >,
  locationsByBattleId: ReadonlyMap<BattleId, DailyRaidLocationViewModel>,
  poolsByGoalId: ReadonlyMap<string, DailyRaidPool>
): GoalGroup[] {
  const poolsById = new Map(
    [...poolsByGoalId.values()].map((pool) => [pool.poolId, pool])
  )
  const byGoal = new Map<string, Map<string, RaidBreakdownEntry[]>>()
  for (const entry of entries) {
    const groupId = poolsByGoalId.get(entry.goalId)?.poolId ?? entry.goalId
    const resources =
      byGoal.get(groupId) ?? new Map<string, RaidBreakdownEntry[]>()
    const resourceEntries = resources.get(entry.resourceId) ?? []
    resourceEntries.push(entry)
    resources.set(entry.resourceId, resourceEntries)
    byGoal.set(groupId, resources)
  }
  const urgencyOf = (groupId: string, resourceId: string) =>
    poolsById.get(groupId)?.urgencyByResource.get(resourceId) ??
    resourceUrgencyByGoalAndResource.get(
      dailyRaidResourceKey(groupId, resourceId)
    )
  const groups = [...byGoal].map(([groupId, resources]) => ({
    pool: poolsById.get(groupId),
    goal: goalsById.get(groupId) ?? {
      ...combinedGroup(groupId, Number.MAX_SAFE_INTEGER),
      unitLabel: groupId,
    },
    // Longest to finish first, then most energy; then same-campaign upgrades of similar energy
    // are pulled together so the player stays in one campaign.
    resources: clusterByCampaign(
      [...resources]
        .map(([resourceId, resourceEntries]) => ({
          resourceId,
          entries: resourceEntries,
        }))
        .toSorted((left, right) => {
          const leftUrgency = urgencyOf(groupId, left.resourceId)
          const rightUrgency = urgencyOf(groupId, right.resourceId)
          const byDays = (rightUrgency?.days ?? -1) - (leftUrgency?.days ?? -1)
          if (byDays !== 0) return byDays
          const byEnergy =
            (rightUrgency?.energyTotal ?? -1) - (leftUrgency?.energyTotal ?? -1)
          if (byEnergy !== 0) return byEnergy
          return left.resourceId.localeCompare(right.resourceId)
        }),
      (resource) => upgradeCampaignKey(resource.entries, locationsByBattleId),
      (resource) => urgencyOf(groupId, resource.resourceId)?.energyTotal
    ),
  }))
  // The entries come in the order the day's energy is spent, which alone tells where a block stands.
  return poolsById.size > 0
    ? groups
    : groups.toSorted((a, b) => a.goal.priority - b.goal.priority)
}
