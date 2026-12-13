import { useState } from "react"
import { useTranslation } from "react-i18next"
import { raidTicketIcon } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import type { BattleId } from "@workspace/game-domain"

import type { DailyRaidsReadyViewModel } from "../../model/daily-raids.domain"
import { exhaustedBattleIdsOf } from "../../model/material-details"
import type { RaidDaySchedule } from "@/entities/goal-farming"
import { energyIconUrl, EntityIcon, ListDivider } from "@/shared/ui"
import type { PlanCell, PlanDayCells } from "../../model/plan-day-cells"
import { UnitIcon } from "../resource-card"
import { PlanMaterialCell } from "./plan-material-cell"
import { PlanOnslaughtRuns } from "./plan-onslaught-runs"
import { PlanShopPurchases } from "./plan-shop-purchases"
import { dateTimeFormat, localToday, useDateLocale } from "@/shared/lib"

const NO_BATTLES: ReadonlySet<BattleId> = new Set()

// V1's threshold for calling a day's energy budget "full".
const FULL_ENERGY_RATIO = 0.95

export function PlanDayCard({
  cells,
  day,
  mounted,
  raids,
  selectedUnitId,
}: {
  cells: PlanDayCells
  day: RaidDaySchedule
  mounted: boolean
  raids: DailyRaidsReadyViewModel
  selectedUnitId: string | undefined
}) {
  const { t } = useTranslation("dailies")
  const dateLocale = useDateLocale()
  const ratio = raids.dailyEnergy > 0 ? day.energyTotal / raids.dailyEnergy : 0
  // Day 1 is the viewer's calendar day as of mount (render stays pure), the same `localToday()` the
  // estimates count from, so this card and the Goals completion date agree (#816).
  const [today] = useState(() => localToday())
  const date = new Date(today)
  date.setUTCDate(date.getUTCDate() + day.day - 1)

  // Today only: nodes whose real attempts are spent can't be an alternative until tomorrow.
  const exhaustedBattleIds =
    day.day === 1 ? exhaustedBattleIdsOf(raids) : NO_BATTLES
  const renderCells = (list: PlanCell[], testId: string) => (
    <div className="grid grid-cols-3 gap-1.5" data-testid={testId}>
      {list.map((cell) => (
        <PlanMaterialCell
          key={cell.resourceId}
          cell={cell}
          dimmed={
            selectedUnitId !== undefined &&
            cell.units.every((unit) => !(unit.unitId === selectedUnitId))
          }
          exhaustedBattleIds={exhaustedBattleIds}
          label={raids.resourceLabels.get(cell.resourceId) ?? cell.resourceId}
          raids={raids}
          testId={`plan-cell-${day.day}-${cell.resourceId}`}
          visual={raids.resourceVisuals.get(cell.resourceId)}
        />
      ))}
    </div>
  )

  return (
    <section
      className="flex min-h-(--plan-card-h,28rem) w-[85vw] max-w-84 shrink-0 flex-col gap-2 rounded-[min(var(--radius-4xl),24px)] bg-card p-3 shadow-sm ring-1 ring-foreground/5 md:w-84 dark:ring-foreground/10"
      data-plan-day={day.day}
      data-testid={`plan-day-${day.day}`}
    >
      <header className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-heading text-base font-medium">
            {day.day === 1 ? t("plan.today") : t("plan.day", { day: day.day })}
          </h2>
          <span className="text-xs text-muted-foreground">
            {dateTimeFormat(dateLocale, {
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            }).format(date)}
          </span>
        </div>
        <div aria-hidden="true" className="flex gap-3">
          <span className="flex items-center gap-1 text-xs tabular-nums">
            <EntityIcon size="icon" alt="" src={energyIconUrl} />
            {day.energyTotal}/{raids.dailyEnergy}
          </span>
          <span className="flex items-center gap-1 text-xs tabular-nums">
            <EntityIcon size="icon" alt="" src={raidTicketIcon()} />
            {day.raidsTotal}
          </span>
        </div>
        <p className="sr-only">
          {t("plan.dayStats", {
            energy: day.energyTotal,
            available: raids.dailyEnergy,
            raids: day.raidsTotal,
          })}
        </p>
        <div
          aria-hidden="true"
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn(
              "h-full rounded-full",
              ratio >= FULL_ENERGY_RATIO
                ? "bg-success-foreground"
                : "bg-warning-foreground"
            )}
            data-testid={`plan-day-${day.day}-energy-bar`}
            style={{ width: `${Math.min(1, ratio) * 100}%` }}
          />
        </div>
        <div
          className="flex min-h-6 flex-wrap gap-1"
          data-testid={`plan-day-${day.day}-units`}
        >
          {cells.units.map((unit) => (
            <UnitIcon key={unit.unitId} size="icon" goal={unit} />
          ))}
        </div>
      </header>
      {mounted ? (
        <div className="space-y-3" data-testid={`plan-day-${day.day}-body`}>
          {cells.actionable.length > 0
            ? renderCells(cells.actionable, `plan-day-${day.day}-raids`)
            : null}
          {cells.raided.length > 0 ? (
            <>
              <ListDivider
                data-testid={`plan-day-${day.day}-raided-divider`}
                heading="h3"
                label={t("plan.raided")}
              />
              {renderCells(cells.raided, `plan-day-${day.day}-raided`)}
            </>
          ) : null}
          <PlanShopPurchases
            day={day.day}
            purchases={cells.shops}
            selectedUnitId={selectedUnitId}
          />
          <PlanOnslaughtRuns
            day={day.day}
            runs={cells.onslaught}
            selectedUnitId={selectedUnitId}
          />
        </div>
      ) : null}
    </section>
  )
}
