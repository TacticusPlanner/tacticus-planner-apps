import type { ReactNode } from "react"

import { useEventRewardFormat } from "../model/use-event-reward-format"
import type { EventRewardFormat } from "../model/use-event-reward-format"

/**
 * Gets the reward format where it is rendered and hands it to its children. A host passes it to a
 * part that shows only sometimes (the campaign battle dialog), so reward copy and catalogs load
 * when that part opens, not with the page.
 */
export function WithEventRewardFormat({
  children,
}: {
  children: (format: EventRewardFormat) => ReactNode
}) {
  const format = useEventRewardFormat()
  return <>{children(format)}</>
}
