import { useTranslation } from "react-i18next"

import { SegmentedControl } from "@/shared/ui"

import { FARMING_LOCATIONS } from "../../model/shared/farming-locations"
import type { FarmingLocations } from "../../model/shared/farming-locations"

/** The View slot's Locations switch: rank farming over reached nodes or every node (Insights and
 *  Campaign Events). `testId` prefixes each option's test id. */
export function FarmingLocationsControl({
  value,
  onValueChange,
  testId,
}: {
  value: FarmingLocations
  onValueChange: (value: FarmingLocations) => void
  testId: string
}) {
  const { t } = useTranslation()
  return (
    <SegmentedControl
      label={t("goals.insights.locations.label")}
      onValueChange={onValueChange}
      options={FARMING_LOCATIONS.map((option) => ({
        value: option,
        label: t(`goals.insights.locations.${option}`),
        hint: t(`goals.insights.locations.${option}Hint`),
        testId: `${testId}-${option}`,
      }))}
      testId={testId}
      value={value}
    />
  )
}
