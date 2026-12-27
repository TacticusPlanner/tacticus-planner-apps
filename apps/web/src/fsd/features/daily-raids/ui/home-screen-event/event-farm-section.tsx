import { memo } from "react"
import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { energyIcon } from "@workspace/game-catalog"

import { EntityIcon } from "@/shared/ui"

import type { DailyRaidGoalViewModel } from "../../model/daily-raids.domain"
import type {
  EventFarm,
  EventFarmEmptyReason,
  EventFarmOrder,
} from "../../model/home-screen-event-farm"
import type { EventRaidRule } from "../../model/home-screen-event-rules"
import type { TodayQuickFilterOptions } from "../../model/today-quick-filters/today-quick-filters"
import { useDailyRaids } from "../../model/use-daily-raids"
import { useListPaging } from "../../model/use-list-paging"
import { ListPagingControls } from "../list-paging-controls"
import { CampaignGroupedList } from "../campaign-group"
import type { RaidLocationTarget } from "../raid-location-name"
import { RaidsEmptyNote } from "../raids-empty-note"
import { RaidState } from "../raid-state"
import { ResourceIconWithTooltip } from "../resource-icon"
import { ResourceStock } from "../resource-stock"
import { EventGoalIcons } from "./event-goal-icons"
import { EventLocationRow } from "./event-location-row"
import { EventPointsBadge, EventRateBadges } from "./event-point-badges"

const NO_ROWS: readonly EventFarm["rows"][number][] = []

const EMPTY_KEYS = {
  "no-goals": "hse.raids.empty.noGoals",
  "no-energy": "hse.raids.empty.noEnergy",
  "nothing-contributes": "hse.raids.empty.nothingContributes",
  filtered: "hse.raids.empty.filtered",
} as const satisfies Record<EventFarmEmptyReason, string>

/**
 * The HSE farm list: the point-earning locations that feed the player's goals, chosen over the whole
 * schedule and filled to the energy left today (`planEventFarm`). Each row shows its goals, points
 * (in total, per raid and per energy) and drop. The toolbar's Sort picks points per energy
 * (point-earning nodes even where a cheaper node without points exists, so it can cost more energy
 * per item than Today) or energy per item (the cheapest locations for each material first, with
 * their energy per item shown); the note under it says which. Today's quick filters
 * (`quickFilters`) apply as on Today. Memoised: the HSE page re-renders on every projection
 * keystroke, which changes none of its props.
 */
export const EventFarmSection = memo(function EventFarmSection({
  rule,
  projectId,
  pointsIcon,
  quickFilters,
  order = "points",
  onShowLocation,
  idPrefix = "hse",
  title,
  note,
  stacked = false,
}: {
  /** What the shown event scores raids by. */
  rule: EventRaidRule
  projectId?: string
  /** The shown event's points icon. */
  pointsIcon?: string
  /** Today's quick filters, picked in the raids controls row. */
  quickFilters?: TodayQuickFilterOptions
  order?: EventFarmOrder
  /** Makes each battle's name open its enemies. */
  onShowLocation?: (target: RaidLocationTarget) => void
  /** The test ids' first part: the event page the list is on. */
  idPrefix?: "hse" | "hre"
  /** The list's heading and the note under it; the HSE's own by default. */
  title?: string
  note?: string
  /** The list sits in a half-width column: rates go on a line of their own, as on a phone. */
  stacked?: boolean
}) {
  const { t } = useTranslation("dailies")
  const ratesBelow = useIsMobile() || stacked
  const skulls = "skullsByBattleId" in rule ? rule.skullsByBattleId : undefined
  const raids = useDailyRaids(projectId, {
    homeScreenEventRule: rule,
    eventFarmOrder: order,
    quickFilters,
  })
  const view = raids.status === "ready" ? raids : null
  const farm = view?.eventFarm
  const emptyReason: EventFarmEmptyReason | null =
    raids.status === "no-goals"
      ? "no-goals"
      : raids.status === "no-farmable"
        ? "nothing-contributes"
        : farm
          ? farm.empty
          : null
  const paging = useListPaging(farm?.rows ?? NO_ROWS)

  return (
    <section className="space-y-3" data-testid={`${idPrefix}-raids`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {title ?? t("hse.raids.title")}
        </h2>
        {farm && farm.rows.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Badge data-testid={`${idPrefix}-raids-total`} variant="secondary">
              {pointsIcon ? (
                <EntityIcon size="icon" alt="" src={pointsIcon} />
              ) : null}
              {t("hse.raids.total", { points: farm.totalPoints })}
            </Badge>
            <Badge data-testid={`${idPrefix}-raids-energy`} variant="outline">
              <EntityIcon size="icon" alt="" src={energyIcon()} />
              {t("hse.raids.energy", { energy: farm.totalEnergy })}
            </Badge>
          </div>
        ) : null}
      </div>
      <p
        className="text-sm text-muted-foreground"
        data-testid={`${idPrefix}-raids-note`}
      >
        {note ??
          (order === "energy"
            ? t("hse.raids.noteEnergy")
            : t("hse.raids.note"))}
      </p>
      {raids.status === "loading" || raids.status === "error" ? (
        <RaidState state={raids.status} />
      ) : view && farm && farm.rows.length > 0 ? (
        <>
          <CampaignGroupedList
            battleIdOf={(row) => row.battleId}
            locationsByBattleId={view.locationsByBattleId}
            rows={paging.visible}
            testId={`${idPrefix}-raids-list`}
            renderRow={(row) => {
              const goals = row.goalIds
                .map((goalId) => view.goalsById.get(goalId))
                .filter((goal): goal is DailyRaidGoalViewModel => !!goal)
              const rates = (
                <EventRateBadges
                  energyPerItem={order === "energy" ? row.energyPerItem : null}
                  pointsPerEnergy={row.ratio}
                  pointsPerRaid={row.pointsPerRaid}
                  skulls={skulls?.get(row.battleId)}
                  testId={`${idPrefix}-raid-${row.battleId}`}
                />
              )
              return (
                <EventLocationRow
                  details={ratesBelow ? rates : undefined}
                  key={row.battleId}
                  battleId={row.battleId}
                  onShowLocation={onShowLocation}
                  fallbackLabel={row.battleId}
                  location={view.locationsByBattleId.get(row.battleId)}
                  testId={`${idPrefix}-raid-${row.battleId}`}
                >
                  <EventGoalIcons
                    goals={goals}
                    testId={`${idPrefix}-raid-${row.battleId}-goals`}
                  />
                  <EventPointsBadge
                    points={row.points}
                    pointsIcon={pointsIcon}
                  />
                  {ratesBelow ? null : rates}
                  <span className="flex items-center gap-1">
                    <ResourceIconWithTooltip
                      size="icon-lg"
                      label={
                        view.resourceLabels.get(row.resourceId) ??
                        row.resourceId
                      }
                      visual={view.resourceVisuals.get(row.resourceId)}
                    />
                    <ResourceStock
                      progress={view.resourceTotals.get(row.resourceId)}
                      testId={`${idPrefix}-raid-${row.battleId}-stock`}
                    />
                  </span>
                </EventLocationRow>
              )
            }}
          />
          <ListPagingControls
            paging={paging}
            testId={`${idPrefix}-raids-paging`}
          />
        </>
      ) : emptyReason ? (
        <RaidsEmptyNote
          filtered={emptyReason === "filtered"}
          message={t(EMPTY_KEYS[emptyReason])}
          resetTestId={`${idPrefix}-raids-reset`}
          testId={`${idPrefix}-raids-empty-${emptyReason}`}
        />
      ) : null}
    </section>
  )
})
