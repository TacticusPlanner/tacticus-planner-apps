import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import type { EventFarmOrder } from "../../model/home-screen-event-farm"
import type { EventRaidRule } from "../../model/home-screen-event-rules"
import {
  countActiveFilterGroups,
  emptyRaidsFilters,
} from "../../model/raids-filters/raids-filters.domain"
import { useRaidsFilters } from "../../model/raids-filters/use-raids-filters"
import type { TodayQuickFilterOptions } from "../../model/today-quick-filters/today-quick-filters"
import { useHomeScreenEventLocations } from "../../model/use-home-screen-event-locations"
import { useListPaging } from "../../model/use-list-paging"
import { CampaignGroupedList } from "../campaign-group"
import type { RaidLocationTarget } from "../raid-location-name"
import { ListPagingControls } from "../list-paging-controls"
import { ResourceIconWithTooltip } from "../resource-icon"
import { EventLocationRow } from "./event-location-row"
import { EventPointsBadge, EventRateBadges } from "./event-point-badges"

/**
 * The HSE list with "Ignore goals" on, in place of the farm list: every location that earns event
 * points, goals ignored and energy unlimited, in the Sort switch's order (points per energy, or the
 * cheapest locations for their drop first). Each row shows the drop and how many the player holds
 * (no goal target), the attempts left today with their points, and points per raid and per energy
 * (energy per item with the energy order). Paged like the farm list.
 */
export function EventLocationsSection({
  rule,
  pointsIcon,
  quickFilters,
  order = "points",
  ignoreProgress = false,
  onShowLocation,
  idPrefix = "hse",
  title,
  note,
  stacked = false,
}: {
  rule: EventRaidRule
  pointsIcon?: string
  quickFilters?: TodayQuickFilterOptions
  order?: EventFarmOrder
  /** Also lists the battles the player has not reached (`useHomeScreenEventLocations`). */
  ignoreProgress?: boolean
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
  const state = useHomeScreenEventLocations(rule, {
    quickFilters,
    order,
    ignoreProgress,
  })
  const [filters, setFilters] = useRaidsFilters()
  const filtered = countActiveFilterGroups(filters) > 0
  const paging = useListPaging(
    state.status === "ready" ? state.locations : NO_LOCATIONS
  )

  return (
    <section className="space-y-3" data-testid={`${idPrefix}-raids`}>
      <h2 className="text-lg font-semibold">{title ?? t("hse.raids.title")}</h2>
      <p
        className="text-sm text-muted-foreground"
        data-testid={`${idPrefix}-raids-note`}
      >
        {note ??
          (order === "energy"
            ? t("hse.raids.noteIgnoreGoalsEnergy")
            : t("hse.raids.noteIgnoreGoals"))}
      </p>
      {state.status === "loading" ? (
        <div
          className="flex min-h-24 items-center justify-center"
          data-testid={`${idPrefix}-raids-loading`}
        >
          <Spinner className="size-icon-md" />
        </div>
      ) : state.locations.length > 0 ? (
        <>
          <CampaignGroupedList
            battleIdOf={(location) => location.battleId}
            locationsByBattleId={state.locationsByBattleId}
            rows={paging.visible}
            testId={`${idPrefix}-raids-list`}
            renderRow={(location) => {
              const resource = state.resourceByBattleId.get(location.battleId)
              const rates = (
                <EventRateBadges
                  energyPerItem={
                    order === "energy" ? location.energyPerItem : null
                  }
                  pointsPerEnergy={location.pointsPerEnergy}
                  pointsPerRaid={location.pointsPerRaid}
                  skulls={skulls?.get(location.battleId)}
                  testId={`${idPrefix}-raid-${location.battleId}`}
                />
              )
              return (
                <EventLocationRow
                  details={ratesBelow ? rates : undefined}
                  key={location.battleId}
                  battleId={location.battleId}
                  onShowLocation={onShowLocation}
                  fallbackLabel={location.battleId}
                  location={state.locationsByBattleId.get(location.battleId)}
                  testId={`${idPrefix}-raid-${location.battleId}`}
                >
                  {resource ? (
                    <span className="flex items-center gap-1">
                      <ResourceIconWithTooltip
                        size="icon-lg"
                        label={resource.label}
                        visual={resource.visual}
                      />
                      <span
                        className="text-xs text-muted-foreground tabular-nums"
                        data-testid={`${idPrefix}-raid-${location.battleId}-owned`}
                      >
                        {t("hse.raids.owned", {
                          count:
                            state.ownedByBattleId.get(location.battleId) ?? 0,
                        })}
                      </span>
                    </span>
                  ) : null}
                  {location.points !== null ? (
                    <EventPointsBadge
                      points={location.points}
                      pointsIcon={pointsIcon}
                    />
                  ) : null}
                  {ratesBelow ? null : rates}
                </EventLocationRow>
              )
            }}
          />
          <ListPagingControls
            paging={paging}
            testId={`${idPrefix}-raids-paging`}
          />
        </>
      ) : (
        <div
          className="space-y-2 text-sm text-muted-foreground"
          data-testid={`${idPrefix}-raids-empty-locations`}
        >
          <p>
            {t(
              filtered
                ? "hse.raids.empty.filtered"
                : "hse.raids.empty.noLocations"
            )}
          </p>
          {filtered ? (
            <Button
              data-testid={`${idPrefix}-raids-reset`}
              onClick={() => setFilters(emptyRaidsFilters)}
              size="sm"
              variant="outline"
            >
              {t("raidsFilters.filteredOut.reset")}
            </Button>
          ) : null}
        </div>
      )}
    </section>
  )
}

const NO_LOCATIONS: readonly never[] = []
