import { CalendarDays } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatShortDate } from "@/shared/lib"

import type { CampaignEventWindow } from "../../model/campaign-events/event-schedule"
import type { CampaignEventScheduleState } from "../../model/campaign-events/use-campaign-event-schedule"

/**
 * One line on when to plan for: the event running now and until when, and when the next one starts.
 * A projected (unconfirmed) date reads as approximate. Nothing renders when the calendar knows neither.
 */
export function EventScheduleNote({
  schedule,
  runningLabel,
}: {
  schedule: CampaignEventScheduleState
  /** The running event's name, when the game reported which one it is. */
  runningLabel: string | undefined
}) {
  const { t, i18n } = useTranslation()
  const date = (window: CampaignEventWindow, at: "startUtc" | "endUtc") => {
    const formatted = formatShortDate(window[at], i18n.resolvedLanguage ?? "en")
    return window.confirmed
      ? formatted
      : t("goals.campaignEvents.schedule.about", { date: formatted })
  }
  const parts = [
    schedule.running
      ? runningLabel
        ? t("goals.campaignEvents.schedule.running", {
            event: runningLabel,
            date: date(schedule.running, "endUtc"),
          })
        : t("goals.campaignEvents.schedule.runningUnknown", {
            date: date(schedule.running, "endUtc"),
          })
      : null,
    schedule.next
      ? t("goals.campaignEvents.schedule.next", {
          date: date(schedule.next, "startUtc"),
        })
      : null,
  ].filter((part): part is string => part !== null)
  if (parts.length === 0) return null

  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="campaign-events-planner-schedule"
    >
      <CalendarDays aria-hidden className="size-icon-sm shrink-0" />
      <span>{parts.join(" · ")}</span>
    </p>
  )
}
