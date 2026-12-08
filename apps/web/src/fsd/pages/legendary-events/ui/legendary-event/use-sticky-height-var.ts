import { useEffect } from "react"
import type { RefObject } from "react"

/**
 * Publishes an element's height as a CSS variable on the document root while `enabled`, so the
 * strips that stick under it take its real height instead of a hard-coded offset (LE audit 4, E3:
 * a fixed 2.875rem put the lane picker 12px over the 58px tab strip). Removed on unmount.
 */
export function useStickyHeightVar(
  ref: RefObject<HTMLElement | null>,
  name: `--${string}`,
  enabled: boolean
) {
  useEffect(() => {
    const element = ref.current
    if (!enabled || !element) return
    const root = document.documentElement
    const publish = () =>
      root.style.setProperty(
        name,
        `${element.getBoundingClientRect().height}px`
      )
    publish()
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(publish)
    observer?.observe(element)
    return () => {
      observer?.disconnect()
      root.style.removeProperty(name)
    }
  }, [ref, name, enabled])
}

/** The LE event page's sticky strips on phones (fallbacks: their usual heights). */
export const LE_TABS_HEIGHT_VAR = "--le-tabs-h"
export const LE_LANES_HEIGHT_VAR = "--le-lanes-h"
