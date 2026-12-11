import { Outlet, useMatch, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { Tabs } from "@workspace/ui/components/tabs"

import { IN_PAGE_NAVIGATION } from "@/shared/lib"
import { PageTabsList, PageTabsTrigger } from "@/shared/ui"

import {
  INVENTORY_TABS,
  inventoryTabPath,
  isInventoryTab,
} from "../../model/inventory-tabs"

/**
 * My game > Inventory: what the player holds, read from the last sync, with what their goals still
 * need. The page's tabs (Upgrades, Ascension) are routes and use the game's own names; each tab owns
 * its toolbar. How old the counts are shows on the shell's Sync control.
 */
export function InventoryPage() {
  const { t } = useTranslation(["inventory", "gameUi"])
  const navigate = useNavigate()
  const tab = useMatch("/my-game/inventory/:tab")?.params.tab
  const selected = isInventoryTab(tab) ? tab : "upgrades"

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="inventory-page">
      <Tabs
        value={selected}
        onValueChange={(value) => {
          if (isInventoryTab(value))
            void navigate(inventoryTabPath(value), {
              state: IN_PAGE_NAVIGATION,
            })
        }}
      >
        <PageTabsList
          pageLevel
          aria-label={t("inventory:page.tabsLabel")}
          data-testid="inventory-tabs"
        >
          {INVENTORY_TABS.map((value) => (
            <PageTabsTrigger key={value} value={value}>
              {t(`gameUi:inventory.tabs.${value}`)}
            </PageTabsTrigger>
          ))}
        </PageTabsList>
      </Tabs>
      <Outlet />
    </div>
  )
}
