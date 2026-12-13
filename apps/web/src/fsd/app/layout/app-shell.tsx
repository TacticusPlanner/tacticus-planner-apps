import { lazy, Suspense, useCallback, useEffect, useState } from "react"
import { matchPath, useLocation } from "react-router"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { useIsAuthenticated } from "@azure/msal-react"

import {
  GameCatalogProvider,
  PlayerDataProvider,
  PostHogProvider,
  UserJotProvider,
} from "../providers"
import { CreateGoalLauncherProvider } from "@/features/goal-planning"
import type { CreateGoalPrefill } from "@/features/goal-planning"

import { GameCatalogInitGate } from "../boot/game-catalog-init-gate"
import { HseLiveProvider } from "./hse-live-provider"
import { DesktopShell } from "./desktop-layout"
import { documentTitle } from "./document-title"
import { PageTourButton } from "@/shared/tour"
import { PageHeaderSlotProvider } from "@/shared/ui"
import { MobileShell } from "./mobile-layout"
import {
  filterVisibleNavItems,
  subItemDescription,
  subItemLabel,
} from "./nav-items"
import type { NavItem } from "./nav-items"
import { useRecordRecentPage } from "./recent-pages"
import { resolveActiveNavigation } from "./resolve-active-navigation"
import { createGoalScopeProjectId } from "./create-goal-scope"
import { useDesktopMenuState } from "./use-desktop-menu-state"
import { useNavItems } from "./use-nav-items"
import { useQuickActions } from "./use-quick-actions"
import { useSectionEntryPath } from "./use-section-entry-path"

// Idle until the user opens it (via onCreateGoal), so it's lazy-loaded rather than pulled into the
// shell's own chunk — mirrors the route-level lazy-load idiom in routes.tsx.
const CreateGoalSheet = lazy(() =>
  import("@/features/goal-planning").then((m) => ({
    default: m.CreateGoalSheet,
  }))
)

const QuickCreateProjectSheet = lazy(() =>
  import("./quick-create-project-sheet").then((m) => ({
    default: m.QuickCreateProjectSheet,
  }))
)

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL

export function AppShell() {
  // Also declares the `dailies` namespace: Dailies' child labels/descriptions live there instead
  // of `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const isMobile = useIsMobile()
  const isAuthenticated = useIsAuthenticated()
  const { pathname } = useLocation()
  const navItems = useNavItems()

  // The header still resolves against the unfiltered tree below, so a signed-out visit to a
  // sign-in-only route keeps its title while the auth guard handles it.
  const visibleItems = filterVisibleNavItems(navItems, isAuthenticated)

  const { activeItem, activeChild } = resolveActiveNavigation(
    navItems,
    pathname
  )
  // Navigation search lists the last pages opened; a section with child pages is never one itself.
  useRecordRecentPage(
    activeChild?.path ??
      ((activeItem?.children?.length ?? 0) === 0 ? activeItem?.path : undefined)
  )
  // Pages outside the navigation name themselves (a roster shared by link).
  const routeTitle = matchPath("/shared/roster/:token", pathname)
    ? t("myGame.sharedRoster.title")
    : undefined
  const pageTitle = activeChild
    ? subItemLabel(t, activeChild)
    : activeItem
      ? t(activeItem.labelKey)
      : routeTitle
  const pageDescription = activeChild
    ? subItemDescription(t, activeChild)
    : activeItem
      ? t(activeItem.descriptionKey)
      : undefined
  // Desktop's header title stays pinned to the top-level section (never swaps to the active
  // child, unlike `pageTitle` above) — see design.md's "Desktop header composition" decision.
  const sectionTitle = activeItem ? t(activeItem.labelKey) : routeTitle
  // The section menu and mobile tab row list the active section's children, so they get the
  // visible copy (sign-in-only children dropped). A section hidden altogether keeps its
  // unfiltered entry so its protected route still renders a header while the guard runs.
  const visibleActiveSection =
    visibleItems.find((item) => item.path === activeItem?.path) ?? activeItem

  useEffect(() => {
    document.title = documentTitle(pageTitle, t("app.name"))
  }, [pageTitle, t])

  return (
    <GameCatalogProvider baseUrl={apiBaseUrl}>
      <GameCatalogInitGate>
        {/* Unlike the catalog, player data is per-account and not required to render the shell, so it
            is not gated behind an init screen — it syncs in the background once authenticated. */}
        <PlayerDataProvider baseUrl={apiBaseUrl}>
          <UserJotProvider>
            <PostHogProvider routeGroup={activeItem?.path}>
              <ShellContent
                activeSection={visibleActiveSection}
                isAuthenticated={isAuthenticated}
                isMobile={isMobile}
                navItems={navItems}
                pageDescription={pageDescription}
                pageTitle={pageTitle}
                sectionTitle={sectionTitle}
                visibleItems={visibleItems}
              />
            </PostHogProvider>
          </UserJotProvider>
        </PlayerDataProvider>
      </GameCatalogInitGate>
    </GameCatalogProvider>
  )
}

function ShellContent({
  activeSection,
  isAuthenticated,
  isMobile,
  navItems,
  pageDescription,
  pageTitle,
  sectionTitle,
  visibleItems,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  isMobile: boolean
  navItems: NavItem[]
  pageDescription: string | undefined
  pageTitle: string | undefined
  sectionTitle: string | undefined
  visibleItems: NavItem[]
}) {
  const [createOpen, setCreateOpen] = useState(false)
  const [createPrefill, setCreatePrefill] = useState<CreateGoalPrefill>()
  const [createProjectOpen, setCreateProjectOpen] = useState(false)
  // Lives here, above the mobile/desktop branch, so it survives route changes and breakpoint
  // crossings.
  const { sectionExpanded, setSectionExpanded } = useDesktopMenuState()
  const { pathname, search } = useLocation()
  const { getEntryPath } = useSectionEntryPath(visibleItems, pathname)
  // Stable, so CreateGoalLauncherProvider's value does not change on every shell render.
  const launchCreateGoal = useCallback((prefill?: CreateGoalPrefill) => {
    setCreatePrefill(prefill)
    setCreateOpen(true)
  }, [])
  const handleCreateOpenChange = (open: boolean) => {
    setCreateOpen(open)
    if (!open) setCreatePrefill(undefined)
  }
  const onCreateGoal = () => {
    const projectId = createGoalScopeProjectId(pathname, search)
    launchCreateGoal(projectId ? { projectIds: [projectId] } : undefined)
  }
  const quickActions = useQuickActions({
    isAuthenticated,
    onCreateGoal,
    onCreateGoalFor: (unit) => {
      const projectId = createGoalScopeProjectId(pathname, search)
      launchCreateGoal(projectId ? { ...unit, projectIds: [projectId] } : unit)
    },
    onCreateProject: () => setCreateProjectOpen(true),
  })
  const shellProps = {
    activeSection,
    isAuthenticated,
    visibleItems,
    pageDescription,
    pageTitle,
    sectionTitle,
    // Global entry points (sidebar, bottom nav, Ctrl/Cmd+G) preselect the Goals page's project scope.
    onCreateGoal,
    quickActions,
  }

  const shell = (
    <CreateGoalLauncherProvider onLaunch={launchCreateGoal}>
      {/* Pages put their Settings button in the header the shell draws (PageHeaderSettings). */}
      <PageHeaderSlotProvider>
        {isMobile ? (
          <MobileShell {...shellProps} navItems={navItems} />
        ) : (
          <DesktopShell
            {...shellProps}
            getEntryPath={getEntryPath}
            onSectionExpandedChange={setSectionExpanded}
            sectionExpanded={sectionExpanded}
          />
        )}
      </PageHeaderSlotProvider>
      {isAuthenticated ? (
        <Suspense fallback={null}>
          <CreateGoalSheet
            open={createOpen}
            onOpenChange={handleCreateOpenChange}
            prefill={createPrefill}
            headerAction={<PageTourButton />}
          />
          <QuickCreateProjectSheet
            onOpenChange={setCreateProjectOpen}
            open={createProjectOpen}
          />
        </Suspense>
      ) : null}
    </CreateGoalLauncherProvider>
  )

  // One shared HSE query for the nav indicators; signed-out visitors never read the calendar.
  return isAuthenticated ? <HseLiveProvider>{shell}</HseLiveProvider> : shell
}
