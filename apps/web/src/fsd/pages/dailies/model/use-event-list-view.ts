import { useCallback, useMemo } from "react"
import { useSearchParams } from "react-router"

import type { HseListView } from "@/features/daily-raids"

/** The raid list's Sort (`energy` or `ignoreGoals`; points per energy without it), so a reload or
 * link keeps it. */
const ORDER_PARAM = "order"
const IGNORE_GOALS_PARAM = "ignoreGoals"

/** The raid list's Sort and "Ignore goals" on the HSE and HRE tabs, held in the URL. Both values are
 *  stable, so the memoised farm list does not re-render on a keystroke elsewhere on the page. */
export function useEventListView(): [HseListView, (view: HseListView) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedOrder = searchParams.get(ORDER_PARAM)
  const order = requestedOrder === "energy" ? "energy" : "points"
  // `?order=ignoreGoals` is the link shape from when Ignore goals was a Sort option.
  const ignoreGoals =
    searchParams.get(IGNORE_GOALS_PARAM) === "1" ||
    requestedOrder === "ignoreGoals"
  const setView = useCallback(
    (view: HseListView) =>
      setSearchParams(
        (previous) => {
          const params = new URLSearchParams(previous)
          if (view.order === "points") params.delete(ORDER_PARAM)
          else params.set(ORDER_PARAM, view.order)
          if (view.ignoreGoals) params.set(IGNORE_GOALS_PARAM, "1")
          else params.delete(IGNORE_GOALS_PARAM)
          return params
        },
        { replace: true }
      ),
    [setSearchParams]
  )
  const view = useMemo(
    () => ({ order, ignoreGoals }) as const,
    [order, ignoreGoals]
  )
  return [view, setView]
}
