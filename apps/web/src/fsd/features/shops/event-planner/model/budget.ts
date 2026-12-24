import type { GameCatalogEventShop } from "@workspace/game-catalog"

// The event's currency budget (spec event-shop-shopping-list): the estimated income over the whole
// event against what the plan spends. Amounts are in the event currency.

export interface EventShopBudget {
  /** Bought plus still to buy; missed packs were never paid for. */
  spend: number
  /** Σ estimated free income over every week. */
  free: number
  /** `free` plus Σ the bonus shipment over every week. */
  withBonus: number
}

/** The shopping list total: what the plan spends, bought plus still to buy. Missed packs were never
 *  paid for, so they don't count. */
export function listTotal(totals: { bought: number; stillToBuy: number }) {
  return totals.bought + totals.stillToBuy
}

/**
 * The budget, or null when any week of the event has no estimated income: a partial sum would read
 * as a budget for the whole event and understate it.
 */
export function eventShopBudget(
  event: Pick<GameCatalogEventShop, "weeks">,
  totals: { bought: number; stillToBuy: number }
): EventShopBudget | null {
  if (event.weeks.length === 0) return null
  let free = 0
  let bonus = 0
  for (const week of event.weeks) {
    const income = week.estimatedWeeklyIncome
    if (!income) return null
    free += income.free
    bonus += income.bonusShipment
  }
  return {
    spend: listTotal(totals),
    free,
    withBonus: free + bonus,
  }
}

export interface EventShopWeekBudget {
  week: number
  /** The week's share of the list total. */
  spend: number
  /** The week's estimated free income. */
  free: number
  /** The week's estimated free income plus its bonus shipment. */
  withBonus: number
  /** Free income earned up to the end of this week minus what the list spends by then (negative when
   *  the list goes over). What a week leaves carries over to the next one. */
  freeLeft: number
  /** The same with the bonus shipments. */
  withBonusLeft: number
}

/**
 * The budget week by week: a week's currency can't be spent before it is earned, so a list that fits
 * the whole event can still go over in an early week. The last week's leftovers equal
 * `eventShopBudget`'s. Null for a one-week event (the event's budget says it all) and when any week has
 * no estimated income. `spending` holds the weeks with entries; the other weeks spend nothing.
 */
export function eventShopWeekBudgets(
  event: Pick<GameCatalogEventShop, "weeks">,
  spending: readonly { week: number; spend: number }[]
): EventShopWeekBudget[] | null {
  if (event.weeks.length < 2) return null
  const spendByWeek = new Map(spending.map(({ week, spend }) => [week, spend]))
  const budgets: EventShopWeekBudget[] = []
  let freeLeft = 0
  let withBonusLeft = 0
  for (const { week, estimatedWeeklyIncome: income } of event.weeks.toSorted(
    (a, b) => a.week - b.week
  )) {
    if (!income) return null
    const spend = spendByWeek.get(week) ?? 0
    const withBonus = income.free + income.bonusShipment
    freeLeft += income.free - spend
    withBonusLeft += withBonus - spend
    budgets.push({
      week,
      spend,
      free: income.free,
      withBonus,
      freeLeft,
      withBonusLeft,
    })
  }
  return budgets
}
