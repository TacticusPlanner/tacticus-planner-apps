import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import { EntityIcon } from "@/shared/ui"

/** A Legendary Event's unit portrait beside its name in a select, or a blank disc when it has none. */
export function EventPortrait({ eventId }: { eventId: string }) {
  const portrait = characterIcon(eventId as UnitId)
  return portrait ? (
    <EntityIcon
      size="icon"
      alt=""
      className="shrink-0 rounded-full object-cover"
      src={portrait}
    />
  ) : (
    <span
      aria-hidden="true"
      className="size-5 shrink-0 rounded-full bg-muted"
    />
  )
}
