import { useEffect, useRef } from "react"
import { NavigationType, useLocation, useNavigationType } from "react-router"

import { isInPageNavigation } from "@/shared/lib"
import { useTour } from "@/shared/tour"

/** id of the shell's page `h1` (desktop and mobile header), the target of route-change focus. */
export const PAGE_HEADING_ID = "page-heading"

/**
 * Moves focus to the shell's page heading after a client-side route change, so screen readers
 * announce the new page. Compares against the previous pathname (not a first-render flag) so the
 * initial load and Strict Mode's double effect never move focus, and search-param-only changes
 * keep focus where it is. Skips while a dialog holds focus or the tour overlay is running, and
 * when a tab holds focus: an in-page tab strip that keeps its tab in the path (the LE event tabs)
 * activates a tab on an arrow key, and focus stays on the tab (LE audit 4, E4).
 */
export function useFocusPageHeadingOnNavigate() {
  const { pathname } = useLocation()
  const { isRunning } = useTour()
  const previousPathname = useRef(pathname)

  useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    if (isRunning) return
    if (
      document.activeElement?.closest(
        '[role="dialog"],[role="alertdialog"],[role="tab"]'
      )
    )
      return
    document.getElementById(PAGE_HEADING_ID)?.focus({ preventScroll: true })
  }, [pathname, isRunning])
}

/**
 * Scrolls to the top when a link or button opens another page (a PUSH to a new pathname), so a page
 * never opens part-scrolled at the previous page's position (LE audit 4, E2). In-page changes keep
 * the scroll: tab switches and jumps replace history or carry `IN_PAGE_NAVIGATION` state (tab strips
 * that push, such as Survival's), and back/forward (POP) is left to the browser. A link to an
 * anchor (`#id`) keeps its own scroll.
 */
export function useScrollResetOnNavigate() {
  const location = useLocation()
  const { pathname, hash } = location
  const state: unknown = location.state
  const navigationType = useNavigationType()
  const previousPathname = useRef(pathname)

  useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    if (navigationType !== NavigationType.Push || hash) return
    if (isInPageNavigation(state)) return
    window.scrollTo({ top: 0 })
  }, [pathname, hash, state, navigationType])
}
