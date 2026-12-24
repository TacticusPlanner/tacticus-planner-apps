import type { GameCatalogEventShop } from "@workspace/game-catalog"

import { eventShopBudget, listTotal } from "@/features/shops/event-planner"
import type { ShoppingList } from "@/features/shops/event-planner"

import { weeksOverFree } from "./week-budget.view-model"

export interface TotalsBarView {
  /** The shopping list total: bought plus still to buy. */
  total: number
  /** The event's estimated free income minus the total (negative when the list goes over), or null
   *  when the event has no income estimate. */
  freeLeft: number | null
  /** The first week the list goes over the free income earned by then although it fits the whole
   *  event's, with how far over; null otherwise. */
  weekOver: { week: number; over: number } | null
}

/**
 * What the sticky shopping list bar shows: the list total the player plans against, and how it
 * compares with the event's free income, or the first week that overspends it.
 */
export function totalsBarView(
  event: Pick<GameCatalogEventShop, "weeks" | "startUtc" | "dayCount">,
  list: Pick<ShoppingList, "totals" | "all" | "ended">,
  todayIndex: number
): TotalsBarView {
  const budget = eventShopBudget(event, list.totals)
  const freeLeft = budget ? budget.free - budget.spend : null
  const [first] =
    freeLeft !== null && freeLeft >= 0
      ? weeksOverFree(event, list, todayIndex)
      : []
  return {
    total: listTotal(list.totals),
    freeLeft,
    weekOver: first ? { week: first[0], over: first[1] } : null,
  }
}
