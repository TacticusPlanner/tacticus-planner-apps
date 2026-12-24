import { useMemo } from "react"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { MINUTE_MS, useNow } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { offerEventDates } from "./offer-event-dates"
import type { OfferEventDates } from "./offer-event-dates"

const NO_DATES: OfferEventDates = { windows: new Map(), hreHeroes: new Map() }

const toActiveCampaignEventId = (
  liveProgress: PlayerDataChunkDto<"live-progress"> | null
) => liveProgress?.activeCampaignEventId ?? null

/**
 * What dates the offers' events (the events calendar, the seasonal events' shops, the Hero Release
 * Events' heroes and the player's running campaign event), and the time to judge them at. Until the
 * calendar is read nothing is dated: `ready` tells a page to wait rather than show it all as undated.
 * A failed read is ready too, with nothing dated.
 */
export function useOfferEventDates(): {
  dates: OfferEventDates
  nowMs: number
  ready: boolean
} {
  const nowMs = useNow(MINUTE_MS)
  const calendar = useCatalogDataset("events-calendar")
  const shopsRead = useCatalogDataset("event-shops")
  const hre = useCatalogDataset("hre")
  const campaign = usePlayerChunk("live-progress", toActiveCampaignEventId)
  const rows = calendar.status === "ready" ? calendar.data : undefined
  const shops = shopsRead.status === "ready" ? shopsRead.data : undefined
  const events = hre.status === "ready" ? hre.data : undefined
  const activeCampaign = campaign.status === "ready" ? campaign.data : null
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
    return offerEventDates({ rows, shops, hreHeroes, activeCampaign, nowMs })
  }, [rows, shops, events, activeCampaign, nowMs])
  return {
    dates,
    nowMs,
    ready: calendar.status !== "loading" && shopsRead.status !== "loading",
  }
}
