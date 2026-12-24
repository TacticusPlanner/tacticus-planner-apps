import type {
  LinkGuildWarMap,
  LinkGuildWarMapSlot,
  LinkGuildWarMapZone,
} from "@workspace/link-extractor"

/** How many of a zone's defender slots are beaten, of all its slots. */
export function zoneProgress(zone: LinkGuildWarMapZone): {
  beaten: number
  total: number
} {
  const slots = zone.halves.flatMap((half) => half.slots)
  return {
    beaten: slots.filter((slot) => slot.defeated).length,
    total: slots.length,
  }
}

/** A side's zones as the game draws the front line: HQ's row on top, the trenches at the bottom,
 *  each row left to right. */
export function frontLineRows(
  zones: readonly LinkGuildWarMapZone[]
): LinkGuildWarMapZone[][] {
  const rows = new Map<number, LinkGuildWarMapZone[]>()
  for (const zone of zones) {
    rows.set(zone.row, [...(rows.get(zone.row) ?? []), zone])
  }
  return [...rows.keys()]
    .toSorted((a, b) => b - a)
    .map((row) => (rows.get(row) ?? []).toSorted((a, b) => a.column - b.column))
}

export interface DefenseHalf {
  zone: LinkGuildWarMapZone
  slots: LinkGuildWarMapSlot[]
  beaten: number
}

/** The halves of your guild's zones you defend, with how many of your slots are beaten. */
export function myDefense(map: LinkGuildWarMap): DefenseHalf[] {
  return map.ours.zones.flatMap((zone) =>
    zone.halves
      .filter((half) => half.yours)
      .map((half) => ({
        zone,
        slots: half.slots,
        beaten: half.slots.filter((slot) => slot.defeated).length,
      }))
  )
}
