import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

/** Phone leaderboard cards shown before "Show all": a full list is ~115px a unit, so an uncapped
 *  lane made the Teams tab ~12,000px tall (LE audit 3, T2). */
const PHONE_ROWS = 10

/** The first `PHONE_ROWS` rows with a "Show all N" button under them, until it is pressed. */
export function useCappedRows<T>(rows: readonly T[]): {
  shown: readonly T[]
  showAll: ReactNode
} {
  const { t } = useTranslation("legendaryEvents")
  const [expanded, setExpanded] = useState(false)
  if (expanded || rows.length <= PHONE_ROWS)
    return { shown: rows, showAll: null }
  return {
    shown: rows.slice(0, PHONE_ROWS),
    showAll: (
      <Button
        className="w-full"
        data-testid="leaderboard-show-all"
        onClick={() => setExpanded(true)}
        type="button"
        variant="outline"
      >
        {t("leaderboard.showAll", { count: rows.length })}
      </Button>
    ),
  }
}
