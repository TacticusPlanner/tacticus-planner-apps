import { useTranslation } from "react-i18next"
import { Info } from "lucide-react"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"

import {
  useLegendaryEventProgress,
  useLegendaryEventSyncTimes,
  useLegendaryEvents,
} from "@/entities/legendary-event"
import { useUnitName } from "@/shared/unit-name"

import { otherLiveEvent } from "../../model/shared/other-live-event"

/** Warns that this event's synced figures may belong to another event, live now or at the last sync
 *  (a Tacticus API bug). Shown only with synced progress to doubt, and not dismissable: the first
 *  sync after the live run ends clears it. */
export function OtherEventLiveNotice({ eventId }: { eventId: string }) {
  const { t } = useTranslation("legendaryEvents")
  const events = useLegendaryEvents()
  const progress = useLegendaryEventProgress(eventId)
  const syncTimes = useLegendaryEventSyncTimes()
  const unitName = useUnitName()
  if (events.status !== "ready") return null
  if (progress.status !== "ready" || !progress.data) return null
  // The later of the last complete sync and the last progress download: a sync that failed on
  // another chunk still stores new progress without moving the sync time.
  const syncedAtMs =
    syncTimes.status === "ready"
      ? latest(syncTimes.data.syncedAtMs, syncTimes.data.progressObservedAtMs)
      : null
  const other = otherLiveEvent(events.data, eventId, events.nowMs, syncedAtMs)
  if (!other) return null
  return (
    // A standing note, not an interruption: `role="alert"` would announce it on every visit.
    <Alert
      data-testid="legendary-event-other-live-notice"
      role="note"
      variant="info"
    >
      <Info aria-hidden="true" />
      <AlertDescription>
        {t(other.ended ? "otherEventLive.ended" : "otherEventLive.live", {
          name: unitName("Character", eventId),
          live: unitName("Character", other.event.id),
        })}
      </AlertDescription>
    </Alert>
  )
}

function latest(a: number | null, b: number | null): number | null {
  if (a === null) return b
  return b === null ? a : Math.max(a, b)
}
