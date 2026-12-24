/** The Shops page's tabs, one per shop, the default first. */
export const LIBRARY_SHOP_IDS = [
  "guild",
  "war",
  "rogue-trader",
  "crusade",
] as const
export type LibraryShopId = (typeof LIBRARY_SHOP_IDS)[number]
