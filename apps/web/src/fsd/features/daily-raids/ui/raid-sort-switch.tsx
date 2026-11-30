import { useTranslation } from "react-i18next"

import { SegmentedControl } from "@/shared/ui"

import { RAID_SORTS } from "../model/raid-sort/raid-sort"
import { usePickRaidSort } from "../model/raid-sort/use-pick-raid-sort"

/**
 * "Sort: Time to finish | Rarity" on Dailies > Raids, in the page toolbar's View slot after Group
 * by. Today's plan and Bonus Raids follow it on this browser; it only reorders the upgrades inside
 * each goal (or the Combine goals list), never what gets raided.
 */
export function RaidSortSwitch() {
  const { t } = useTranslation("dailies")
  const [sort, pick] = usePickRaidSort()
  return (
    <SegmentedControl
      label={t("raidSort.label")}
      onValueChange={pick}
      options={RAID_SORTS.map((item) => ({
        value: item,
        label: t(`raidSort.${item}`),
        hint: t(`raidSort.help.${item}`),
        testId: `raid-sort-${item}`,
      }))}
      testId="raid-sort"
      value={sort}
    />
  )
}
