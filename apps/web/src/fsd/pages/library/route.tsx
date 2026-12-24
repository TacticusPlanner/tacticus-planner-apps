// This is the route-config module (it exports the `routes` array, not a component), so Fast Refresh's
// "only export components" rule does not apply.
/* eslint-disable react-refresh/only-export-components */
import { lazy } from "react"
import { Navigate } from "react-router"
import type { RouteObject } from "react-router"

import { redirectOnlyHandle, tabQueryHandle } from "@/shared/analytics"
import { preloadOnMatch } from "@/shared/lib"

import { RAID_BOSSES_TABS } from "./model/raid-bosses/raid-bosses-search"
import { LIBRARY_SHOP_IDS } from "./model/shops/library-shop-ids"
import { CHARACTER_UNIT_TABS, MOW_UNIT_TABS } from "./model/unit/unit-page-tabs"

// The section layout, lazy-loaded by app/routes.tsx (exported from here so the page's public API
// never statically pulls the layout into the entry chunk).
const loadLibraryPage = () =>
  import("./ui/library-page").then((m) => ({ default: m.LibraryPage }))
export const LibraryPage = lazy(loadLibraryPage)
export const preloadLibraryPage = preloadOnMatch(loadLibraryPage)

const loadCharactersListPage = () =>
  import("./ui/characters/characters-list-page").then((m) => ({
    default: m.CharactersListPage,
  }))
const CharactersListPage = lazy(loadCharactersListPage)
const loadCharacterUnitPage = () =>
  import("./ui/character-unit/character-unit-page").then((m) => ({
    default: m.CharacterUnitPage,
  }))
const CharacterUnitPage = lazy(loadCharacterUnitPage)
const loadMowsListPage = () =>
  import("./ui/mows/mows-list-page").then((m) => ({
    default: m.MowsListPage,
  }))
const MowsListPage = lazy(loadMowsListPage)
const loadMowUnitPage = () =>
  import("./ui/mow-unit/mow-unit-page").then((m) => ({
    default: m.MowUnitPage,
  }))
const MowUnitPage = lazy(loadMowUnitPage)
const loadItemsListPage = () =>
  import("./ui/items/items-list-page").then((m) => ({
    default: m.ItemsListPage,
  }))
const ItemsListPage = lazy(loadItemsListPage)
const loadItemPage = () =>
  import("./ui/items/item-page").then((m) => ({ default: m.ItemPage }))
const ItemPage = lazy(loadItemPage)
const loadUpgradesListPage = () =>
  import("./ui/upgrades/upgrades-list-page").then((m) => ({
    default: m.UpgradesListPage,
  }))
const UpgradesListPage = lazy(loadUpgradesListPage)
const loadNpcsPage = () =>
  import("./ui/npcs/npcs-page").then((m) => ({ default: m.NpcsPage }))
const NpcsPage = lazy(loadNpcsPage)
const loadRaidBossesPage = () =>
  import("./ui/raid-bosses/raid-bosses-page").then((m) => ({
    default: m.RaidBossesPage,
  }))
const RaidBossesPage = lazy(loadRaidBossesPage)
const loadShopsBrowsePage = () =>
  import("./ui/shops/shops-browse-page").then((m) => ({
    default: m.ShopsBrowsePage,
  }))
const ShopsBrowsePage = lazy(loadShopsBrowsePage)
const loadCampaignsPage = () =>
  import("./ui/campaigns/campaigns-page").then((m) => ({
    default: m.CampaignsPage,
  }))
const CampaignsPage = lazy(loadCampaignsPage)
const loadOffersPage = () =>
  import("./ui/offers/offers-page").then((m) => ({
    default: m.OffersPage,
  }))
const OffersPage = lazy(loadOffersPage)

// Nested under "/library" вЂ” see app/routes.tsx, which owns the top-level path and the (unprotected)
// layout element, and just splices this array in as `children`.
export const routes: RouteObject[] = [
  {
    index: true,
    element: <Navigate replace to="/library/characters" />,
    handle: redirectOnlyHandle,
  },
  {
    path: "characters",
    element: <CharactersListPage />,
    loader: preloadOnMatch(loadCharactersListPage),
  },
  {
    path: "characters/:entityId",
    element: <CharacterUnitPage />,
    loader: preloadOnMatch(loadCharacterUnitPage),
    handle: tabQueryHandle({
      param: "tab",
      tabs: CHARACTER_UNIT_TABS,
      defaultTab: "details",
    }),
  },
  {
    path: "machines-of-war",
    element: <MowsListPage />,
    loader: preloadOnMatch(loadMowsListPage),
  },
  {
    path: "machines-of-war/:entityId",
    element: <MowUnitPage />,
    loader: preloadOnMatch(loadMowUnitPage),
    handle: tabQueryHandle({
      param: "tab",
      tabs: MOW_UNIT_TABS,
      defaultTab: "details",
    }),
  },
  {
    path: "items",
    element: <ItemsListPage />,
    loader: preloadOnMatch(loadItemsListPage),
  },
  {
    path: "items/:entityId",
    element: <ItemPage />,
    loader: preloadOnMatch(loadItemPage),
  },
  {
    path: "upgrades",
    element: <UpgradesListPage />,
    loader: preloadOnMatch(loadUpgradesListPage),
  },
  // One route for the list and an NPC's page, so the list's filters survive opening an NPC and
  // coming back.
  {
    path: "npcs/:entityId?",
    element: <NpcsPage />,
    loader: preloadOnMatch(loadNpcsPage),
  },
  // One route for the list and a campaign's page, like NPCs.
  {
    path: "campaigns/:entityId?",
    element: <CampaignsPage />,
    loader: preloadOnMatch(loadCampaignsPage),
  },
  {
    path: "raid-bosses",
    element: <RaidBossesPage />,
    loader: preloadOnMatch(loadRaidBossesPage),
    handle: tabQueryHandle({
      param: "tab",
      tabs: RAID_BOSSES_TABS,
      defaultTab: "details",
    }),
  },
  {
    path: "raid-bosses/:entityId",
    element: <RaidBossesPage />,
    loader: preloadOnMatch(loadRaidBossesPage),
    handle: tabQueryHandle({
      param: "tab",
      tabs: RAID_BOSSES_TABS,
      defaultTab: "details",
    }),
  },
  // Shops is a standalone reference route, not an entity collection — no `/:entityId` variant, so it
  // is outside the `library-entity-routes` contract.
  {
    path: "shops",
    element: <ShopsBrowsePage />,
    loader: preloadOnMatch(loadShopsBrowsePage),
    handle: tabQueryHandle({
      param: "shop",
      tabs: LIBRARY_SHOP_IDS,
      defaultTab: "guild",
    }),
  },
  // Offers is a standalone reference route like Shops: the open offer is a `?offer=` dialog.
  {
    path: "offers",
    element: <OffersPage />,
    loader: preloadOnMatch(loadOffersPage),
  },
]
