import { eventDay } from "@workspace/game-catalog"
import type { GameCatalogEventShop } from "@workspace/game-catalog"

import { eventShopWeekBudgets } from "@/features/shops/event-planner"
import type { ShoppingList } from "@/features/shops/event-planner"

/**
 * The weeks whose list costs more than the free income earned by their end, with how far over each
 * goes. Weeks already past are left out: nothing in them can be replanned.
 */
export function weeksOverFree(
  event: Pick<GameCatalogEventShop, "weeks" | "startUtc" | "dayCount">,
  list: Pick<ShoppingList, "all" | "ended">,
  todayIndex: number
): Map<number, number> {
  if (list.ended) return new Map()
  const currentWeek = eventDay(event, Math.max(0, todayIndex)).week
  return new Map(
    (eventShopWeekBudgets(event, list.all) ?? [])
      .filter(({ week, freeLeft }) => week >= currentWeek && freeLeft < 0)
      .map(({ week, freeLeft }) => [week, -freeLeft])
  )
}
