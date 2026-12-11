import { useCallback } from "react"

import { storedPreference, usePersistedSelection } from "@/shared/lib"

export const SECTION_MENU = storedPreference("nav", "sectionMenu")

type MenuState = "expanded" | "collapsed"

function isMenuState(value: unknown): value is MenuState {
  return value === "expanded" || value === "collapsed"
}

/**
 * Presentation state of the desktop section menu, remembered per device: it saves expanded or
 * collapsed in the `tp.nav` record and reads it back on load. Without a saved choice (a new device,
 * a private window, blocked storage) it starts expanded. The main rail has no collapsed state, so
 * it keeps nothing here.
 */
export function useDesktopMenuState() {
  const [section, setSection] = usePersistedSelection(
    SECTION_MENU,
    isMenuState,
    "expanded"
  )
  const setSectionExpanded = useCallback(
    (expanded: boolean) => setSection(expanded ? "expanded" : "collapsed"),
    [setSection]
  )

  return {
    sectionExpanded: section === "expanded",
    setSectionExpanded,
  }
}
