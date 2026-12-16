import { useMemo } from "react"

import { MINUTE_MS, useNow } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

import { offerEventDates } from "./offer-event-dates"
import type { OfferEventDates } from "./offer-event-dates"

const NO_DATES: OfferEventDates = { windows: new Map(), hreHeroes: new Map() }

/**
 * What dates the offers' events (the events calendar and the Hero Release Events' heroes), and the
 * time to judge them at. Until the calendar is read nothing is dated, so no event shows as ended.
 */
export function useOfferEventDates(): {
  dates: OfferEventDates
  nowMs: number
} {
  const nowMs = useNow(MINUTE_MS)
  const calendar = useCatalogDataset("events-calendar")
  const hre = useCatalogDataset("hre")
  const rows = calendar.status === "ready" ? calendar.data : undefined
  const events = hre.status === "ready" ? hre.data : undefined
  const dates = useMemo(() => {
    if (!rows) return NO_DATES
    // The served HRE carries its event number (`trackingEventNumber`) past the typed fields.
    const hreHeroes = new Map(
      (events ?? []).flatMap((event): [number, string][] => {
        const number: unknown = (event as { trackingEventNumber?: unknown })
          .trackingEventNumber
        return typeof number === "number" ? [[number, event.heroId]] : []
      })
    )
    return offerEventDates(rows, hreHeroes)
  }, [rows, events])
  return { dates, nowMs }
}
