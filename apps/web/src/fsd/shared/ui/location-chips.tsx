import type { ReactNode } from "react"
import type { GameIcon } from "@workspace/game-catalog"
import { Badge } from "@workspace/ui/components/badge"

import { EntityIcon } from "./entity-icon"

export type LocationViewModel = {
  id: string
  label: string
  icon?: GameIcon
  variant?: "outline" | "secondary"
  /** Rendered after the label, e.g. a status marker. */
  trailing?: ReactNode
}

export function LocationSection({
  label,
  locations,
}: {
  label: string
  locations: LocationViewModel[]
}) {
  if (locations.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <LocationChips locations={locations} />
    </div>
  )
}

export function LocationChips({
  locations,
}: {
  locations: LocationViewModel[]
}) {
  if (locations.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {locations.map((location) => (
        <Badge
          key={location.id}
          variant={location.variant ?? "outline"}
          className="gap-1 font-normal"
        >
          {location.icon !== undefined ? (
            <EntityIcon size="icon" src={location.icon} alt="" />
          ) : null}
          {location.label}
          {location.trailing}
        </Badge>
      ))}
    </div>
  )
}
