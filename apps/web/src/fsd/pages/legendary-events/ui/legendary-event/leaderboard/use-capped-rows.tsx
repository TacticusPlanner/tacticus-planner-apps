import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

/** Phone leaderboard cards shown before "Show all": a full list is ~115px a unit, so an uncapped
 *  lane made the Teams tab ~12,000px tall (LE audit 3, T2). */
const PHONE_ROWS = 10

/** The first `PHONE_ROWS` rows with a "Show all N" button under them, until it is pressed. The
 *  press holds only for the list it was made on: when `scope` changes (another lane, a search or
 *  filter that changes the rows) the list is capped again, so the page never jumps back to every
 *  card. */
export function useCappedRows<T>(
  rows: readonly T[],
  scope: string
): {
  shown: readonly T[]
  showAll: ReactNode
} {
  const { t } = useTranslation("legendaryEvents")
  const [expandedScope, setExpandedScope] = useState<string | null>(null)
  if (expandedScope === scope || rows.length <= PHONE_ROWS)
    return { shown: rows, showAll: null }
  return {
    shown: rows.slice(0, PHONE_ROWS),
    showAll: (
      <Button
        className="w-full"
        onClick={() => setExpandedScope(scope)}
        type="button"
        variant="outline"
      >
        {t("leaderboard.showAll", { count: rows.length })}
      </Button>
    ),
  }
}
