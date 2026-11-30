import { useState } from "react"

import type { ProjectSummary } from "@/entities/project"
import { reorderableProjectIds } from "./project-order"

/**
 * The Projects page's reorder mode (project-order): on only while at least two projects besides the
 * Default can be ordered, so it ends by itself when one is archived on another device. Leaving it
 * commits nothing: each drop has already saved.
 */
export function useProjectReorderMode(projects: readonly ProjectSummary[]) {
  const [on, setOn] = useState(false)
  const available = reorderableProjectIds(projects).length > 1
  const active = on && available
  return {
    available,
    active,
    toggle: () => setOn(!active),
    exit: () => setOn(false),
  }
}
