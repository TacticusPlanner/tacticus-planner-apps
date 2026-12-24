import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { resolveShopSlotsForDay, todayDow } from "@workspace/game-catalog"
import type { ShopDayOfWeek } from "@workspace/game-catalog"

import { useUpgradesById } from "@/entities/rank-lookup"
import { shopRewardDisplay } from "@/entities/shops/reward"
import { combineReadStates, useSearchParamState } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"

import { LIBRARY_SHOP_IDS } from "./library-shop-ids"
import type { LibraryShopId } from "./library-shop-ids"
import { buildLibraryShopSlots } from "./library-shops.view-model"
import type { LibraryShopSlotView } from "./library-shops.view-model"

export type LibraryShopsViewModel =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | {
      status: "ready"
      day: ShopDayOfWeek
      setDay: (day: ShopDayOfWeek) => void
      shopId: LibraryShopId
      setShopId: (shopId: LibraryShopId) => void
      slots: LibraryShopSlotView[]
    }

const isLibraryShopId = (value: string) =>
  (LIBRARY_SHOP_IDS as readonly string[]).includes(value)

export function useLibraryShops(): LibraryShopsViewModel {
  // Scoped to the reward-display helper's namespaces (first-ns `shops`); the page's own `library:`
  // copy is translated by the subview components, not here.
  const { t } = useTranslation([
    "shops",
    "characters",
    "upgrades",
    "equipmentItems",
  ])
  const [day, setDay] = useState<ShopDayOfWeek>(() => todayDow())
  // In the URL, so a link or a reload keeps the shop, and analytics can name it.
  const [shopId, setShopId] = useSearchParamState<LibraryShopId>(
    "shop",
    isLibraryShopId,
    "guild"
  )
  const read = combineReadStates(
    useCatalogDataset("shops", toById),
    useCatalogDataset("characters", toById),
    useCatalogDataset("mows", toById),
    useCatalogDataset("equipment", toById),
    useUpgradesById()
  )
  const [shops, characters, mows, equipment, upgrades] =
    read.status === "ready" ? read.data : []

  // Keyed on each dataset (each referentially stable while unchanged), not on the combined tuple.
  const slots = useMemo<LibraryShopSlotView[] | null>(() => {
    if (!shops || !characters || !mows || !equipment || !upgrades) return null
    const shop = shops.get(shopId)
    if (!shop) return []

    const rewardContext = {
      t,
      charactersById: characters,
      mowsById: mows,
      equipmentById: equipment,
      upgradesById: upgrades,
    }

    return buildLibraryShopSlots(resolveShopSlotsForDay(shop, day), (offer) => {
      const display = shopRewardDisplay(
        offer.rewardType,
        offer.unitId,
        rewardContext
      )
      return { label: display.label, iconUrl: display.iconUrl }
    })
  }, [shops, characters, mows, equipment, upgrades, shopId, day, t])

  if (read.status === "error") return { status: "error", retry: read.retry }
  if (!slots) return { status: "loading" }
  return { status: "ready", day, setDay, shopId, setShopId, slots }
}
