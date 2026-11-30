import type { GameCatalogEventShop } from "@workspace/game-catalog"

import { eventShopBudget, listTotal } from "@/features/shops/event-planner"

export interface TotalsBarView {
  /** The shopping list total: bought plus still to buy. */
  total: number
  /** The event's estimated free income minus the total (negative when the list goes over), or null
   *  when the event has no income estimate. */
  freeLeft: number | null
}

/**
 * What the sticky shopping list bar shows: the list total the player plans against, and how it
 * compares with the event's free income.
 */
export function totalsBarView(
  event: Pick<GameCatalogEventShop, "weeks">,
  totals: { bought: number; stillToBuy: number }
): TotalsBarView {
  const budget = eventShopBudget(event, totals)
  return {
    total: listTotal(totals),
    freeLeft: budget ? budget.free - budget.spend : null,
  }
}
