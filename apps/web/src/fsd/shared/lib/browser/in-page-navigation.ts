/**
 * Router `state` for a navigation that stays on the same page, such as an in-page tab strip that
 * keeps its tab in the path and pushes history (Survival, Items, Inventory, Guild settings). The
 * shell's scroll reset on a new page leaves such a navigation's scroll alone.
 */
export const IN_PAGE_NAVIGATION = { inPage: true } as const

/** Whether a location's `state` marks an in-page navigation (`IN_PAGE_NAVIGATION`). */
export function isInPageNavigation(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "inPage" in state &&
    state.inPage === true
  )
}
