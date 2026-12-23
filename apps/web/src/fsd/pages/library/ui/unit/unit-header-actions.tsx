import type { ReactNode } from "react"

import { OffersLink, offersPath } from "@/shared/ui"

/** The unit header's actions: Create goal for a signed-in player, and the offers that pay the unit. */
export function UnitHeaderActions({
  unitId,
  createGoal,
  isMobile,
}: {
  unitId: string
  createGoal?: ReactNode
  isMobile: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {createGoal}
      <OffersLink
        className={isMobile ? "h-9.5" : undefined}
        size="sm"
        to={offersPath({ unit: unitId })}
      />
    </div>
  )
}
