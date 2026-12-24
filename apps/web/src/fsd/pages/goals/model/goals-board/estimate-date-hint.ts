import type { TFunction } from "i18next"

import type { EstimateOutcome } from "@/entities/goal-farming"
import { formatEstimateDate } from "@/shared/lib"

/** What a goal's "Done by" date says on hover or tap: the full date, then how the XP for its levels
 *  counts toward it. `setByXp` when the XP, not the materials, is what the date waits for. */
export function estimateDateHint(
  estimate: Exclude<EstimateOutcome, { status: "Blocked" }>,
  t: TFunction,
  locale: string
): { lines: string[]; setByXp: boolean } {
  const { xp } = estimate
  const full = formatEstimateDate(estimate.date, locale, "full")
  const lines = full ? [full] : []
  if (!xp) return { lines, setByXp: false }
  if (xp.status !== "Dated") {
    lines.push(t(`goals.estimate.xp.${xp.status}`))
    return { lines, setByXp: false }
  }
  const short = (date: string) =>
    formatEstimateDate(date, locale, "shortWithYear") ?? date
  if (xp.materials)
    lines.push(
      t("goals.estimate.xp.materials", { date: short(xp.materials.date) })
    )
  lines.push(t("goals.estimate.xp.books", { date: short(xp.date) }))
  if (!xp.materials) lines.push(t("goals.estimate.xp.onlyXp"))
  return { lines, setByXp: !xp.materials || xp.days > xp.materials.days }
}
