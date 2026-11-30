import { useEffect, useState } from "react"

import { rememberCount, rememberedCount } from "./remembered-count"
import type { homeRememberedCounts } from "./remembered-count"

/** The count `spec` remembered from last time (read once, for a loading placeholder), and
 *  remembers `current` once it is known (`null` while loading). */
export function useRememberedCount(
  spec: (typeof homeRememberedCounts)[keyof typeof homeRememberedCounts],
  current: number | null
): number {
  const [remembered] = useState(() => rememberedCount(spec))
  useEffect(() => {
    if (current !== null) rememberCount(spec, current)
  }, [spec, current])
  return remembered
}
