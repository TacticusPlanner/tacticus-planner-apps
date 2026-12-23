import { Outlet } from "react-router"

import { PageContainer } from "@/widgets/page-container"
import { UnitTileSettingsProvider } from "@/features/legendary-event-plan"

/**
 * Parent route for the Legendary Events section: its children (the active events and the All
 * events hub) are listed by the shared app-shell header's section menu (see `use-nav-items.ts`),
 * so this layout keeps only the `<Outlet/>` for the active page. Every page in the section drops the
 * width cap: side-by-side lanes use the whole screen like V1, and the hub's card grid fills the row
 * with as many cards as fit (audit H2). It provides the account's unit tile view once, so every unit chip in the section
 * follows the Settings dialog's Unit tiles.
 */
export function LegendaryEventsLayout() {
  return (
    <PageContainer
      // As tall as the page area, so the plan wizard can keep its footer at the bottom.
      className="max-w-none flex-1"
      data-wide="true"
      data-testid="legendary-events-layout"
    >
      <UnitTileSettingsProvider>
        <Outlet />
      </UnitTileSettingsProvider>
    </PageContainer>
  )
}
