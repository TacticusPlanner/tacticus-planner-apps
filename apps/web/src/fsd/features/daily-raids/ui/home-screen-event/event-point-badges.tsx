import { useTranslation } from "react-i18next"
import { battleDifficultyIcon, energyIcon } from "@workspace/game-catalog"
import { Badge } from "@workspace/ui/components/badge"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

/** The event points of all of a location's raids, on both HSE lists. */
export function EventPointsBadge({
  points,
  pointsIcon,
}: {
  points: number
  pointsIcon?: string
}) {
  const { t } = useTranslation("dailies")
  const number = useNumberFormat()

  return (
    <Badge className="tabular-nums" variant="secondary">
      {pointsIcon ? <EntityIcon size="icon" alt="" src={pointsIcon} /> : null}
      {t("hse.raids.points", { points: number.format(points) })}
    </Badge>
  )
}

/**
 * What one raid of a location is worth, on the HSE and HRE lists: points per raid, which says what
 * the total is made of (rows show no raid count), and points per energy, which the lists rank by.
 * With the energy order its energy per item too, and on an HRE the battle's skulls. Beside the other
 * badges on desktop; on a phone the lists pass them as the row's `details`, so they take a line of
 * their own.
 */
export function EventRateBadges({
  pointsPerRaid,
  pointsPerEnergy,
  energyPerItem,
  skulls,
  testId,
}: {
  pointsPerRaid: number
  pointsPerEnergy: number
  /** Energy per item of the location's drop; null leaves the badge out. */
  energyPerItem: number | null
  /** The battle's skulls of difficulty, in an event that pays points for them. */
  skulls?: number
  /** The row's test id. */
  testId: string
}) {
  const { t } = useTranslation("dailies")
  const oneDecimal = useNumberFormat({ maximumFractionDigits: 1 })
  const twoDecimals = useNumberFormat({ maximumFractionDigits: 2 })

  return (
    <>
      {skulls === undefined ? null : (
        <Badge
          className="tabular-nums"
          data-testid={`${testId}-skulls`}
          variant="outline"
        >
          <EntityIcon
            size="icon"
            alt={t("hse.raids.skulls", { count: skulls })}
            src={battleDifficultyIcon()}
          />
          {skulls}
        </Badge>
      )}
      {energyPerItem !== null ? (
        <Badge
          className="tabular-nums"
          data-testid={`${testId}-per-item`}
          variant="outline"
        >
          {t("hse.raids.perItem", { value: oneDecimal.format(energyPerItem) })}
        </Badge>
      ) : null}
      <Badge className="tabular-nums" variant="outline">
        {t("hse.raids.perRaid", { points: oneDecimal.format(pointsPerRaid) })}
      </Badge>
      <Badge className="tabular-nums" variant="outline">
        <EntityIcon size="icon" alt="" src={energyIcon()} />
        {t("hse.raids.perEnergy", {
          value: twoDecimals.format(pointsPerEnergy),
        })}
      </Badge>
    </>
  )
}
