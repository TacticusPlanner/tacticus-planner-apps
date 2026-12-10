import { useLocation } from "react-router"
import { Trophy } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MobileGuestSignUpSlot, MobileSyncSlot } from "./mobile-nav-actions"
import { mobileNavSectionTarget, useMobileNavTap } from "./mobile-nav-analytics"
import { MobileNavLink } from "./mobile-nav-link"
import type { NavItem } from "./nav-items"

/**
 * The V2 phone bottom bar (VITE_MOBILE_NAV_V2): Home · LE · Sync · Plan · Dailies, all lucide
 * glyphs, Sync in the centre with its status ring. LE opens the running event, or All events. Create goal lives on the Goals toolbar and the
 * Menu's chips, and the Menu opens from the header. A guest gets Library · Sign up · My Game.
 */
export function MobileBottomNavV2({
  isAuthenticated,
  items,
}: {
  isAuthenticated: boolean
  items: NavItem[]
}) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const tap = useMobileNavTap("v2")
  const find = (path: string) => items.find((item) => item.path === path)
  const legendaryEvents = find("/legendary-events")
  const link = (
    item: NavItem | undefined,
    overrides?: Pick<
      Parameters<typeof MobileNavLink>[0],
      "icon" | "label" | "to"
    >
  ) =>
    item ? (
      <MobileNavLink
        {...overrides}
        item={item}
        onTap={() => tap(mobileNavSectionTarget(item.path))}
        pathname={pathname}
      />
    ) : null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-(--mobile-nav-height) border-t bg-topbar pb-[env(safe-area-inset-bottom)]"
      data-slot="mobile-bottom-nav"
      data-testid="primary-nav"
    >
      {isAuthenticated ? (
        <>
          {link(find("/home"))}
          {/* The running event's page while one is live, All events otherwise. */}
          {link(legendaryEvents, {
            icon: Trophy,
            label: t("nav.barLegendaryEvents"),
            to: legendaryEvents?.liveEntryPath,
          })}
          <MobileSyncSlot label={t("nav.barSync")} onTap={() => tap("sync")} />
          {link(find("/plan"))}
          {link(find("/dailies"), { label: t("nav.barDailies") })}
        </>
      ) : (
        <>
          {link(find("/library"))}
          <MobileGuestSignUpSlot onTap={() => tap("signUp")} />
          {link(find("/my-game"))}
        </>
      )}
    </nav>
  )
}
