import { useSyncExternalStore } from "react"
import { ArrowUp } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { scrollPageToTop } from "./scroll-page-to-top"

// A page only counts as "very long" once its scrollable distance is at least this many viewport
// heights — short/medium pages never show the button, no matter how far you scroll.
const LONG_PAGE_VIEWPORT_MULTIPLIER = 1.5
// ...and even on a very long page, the button only appears once the user has scrolled past this
// fraction of the scrollable distance (~15-25% per the design ask; 0.2 splits the difference).
const SCROLL_THRESHOLD_RATIO = 0.2
// Once shown, the button stays until the page drops under these lower bars. While it shows, the
// page gains room for it at the bottom (`mobile-layout.css`), which lowers the scrolled ratio and
// the page's length; without the gap that would hide the button, take the room away, show it again
// and loop until React gives up (Maximum update depth exceeded).
const HIDE_LONG_PAGE_VIEWPORT_MULTIPLIER = 1.25
const HIDE_SCROLL_THRESHOLD_RATIO = 0.15

let shown = false

/** Whether the page is very long and scrolled far enough down to offer the button. */
function readShowScrollToTop(): boolean {
  const viewportHeight = window.innerHeight
  const scrollable = document.documentElement.scrollHeight - viewportHeight
  const lengthBar = shown
    ? HIDE_LONG_PAGE_VIEWPORT_MULTIPLIER
    : LONG_PAGE_VIEWPORT_MULTIPLIER
  const ratioBar = shown ? HIDE_SCROLL_THRESHOLD_RATIO : SCROLL_THRESHOLD_RATIO
  const scrolledRatio = scrollable > 0 ? window.scrollY / scrollable : 0
  shown = scrollable > viewportHeight * lengthBar && scrolledRatio > ratioBar
  return shown
}

/** Notifies on scroll and resize, at most once per animation frame. */
function subscribeToScroll(onChange: () => void): () => void {
  let frame: number | null = null
  const onScrollOrResize = () => {
    if (frame !== null) return
    frame = requestAnimationFrame(() => {
      frame = null
      onChange()
    })
  }
  window.addEventListener("scroll", onScrollOrResize, { passive: true })
  window.addEventListener("resize", onScrollOrResize)
  return () => {
    window.removeEventListener("scroll", onScrollOrResize)
    window.removeEventListener("resize", onScrollOrResize)
    if (frame !== null) cancelAnimationFrame(frame)
    // The next mount (another page, or a test) starts from the "show" bars.
    shown = false
  }
}

function useShowScrollToTop(): boolean {
  return useSyncExternalStore(
    subscribeToScroll,
    readShowScrollToTop,
    () => false
  )
}

/** Mobile-only "back to top" FAB — mounted once in the mobile shell, hidden on desktop by never
 *  being rendered there. Only appears on very long pages, once the user has scrolled a fair way
 *  down (see the thresholds above), so it doesn't clutter short pages or the very top of long ones. */
export function ScrollToTopButton() {
  const { t } = useTranslation()
  const show = useShowScrollToTop()

  if (!show) return null

  return (
    <Button
      aria-label={t("scrollToTop")}
      data-scroll-to-top=""
      data-testid="scroll-to-top-button"
      className="fixed right-5 bottom-[calc(var(--mobile-nav-height)+6rem)] z-40 size-12 rounded-full shadow-lg [&_svg]:size-icon-md"
      size="icon"
      onClick={scrollPageToTop}
    >
      <ArrowUp />
    </Button>
  )
}
