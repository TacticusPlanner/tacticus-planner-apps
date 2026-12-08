import { CalendarDays } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatShortDate } from "@/shared/lib"

import { scheduleNoteParts } from "../../model/campaign-events/event-schedule"
import type { CampaignEventScheduleState } from "../../model/campaign-events/use-campaign-event-schedule"

/** One line on when to plan for: the event running now and until when, and when the next one
 *  starts (see `scheduleNoteParts`). Nothing renders when the calendar knows neither. */
export function EventScheduleNote({
  schedule,
}: {
  schedule: CampaignEventScheduleState
}) {
  const { t, i18n } = useTranslation()
  const parts = scheduleNoteParts(schedule, schedule.activeEventName)
  if (parts.length === 0) return null

  const text = parts.map((part) => {
    const formatted = formatShortDate(part.date, i18n.resolvedLanguage ?? "en")
    const date = part.approximate
      ? t("goals.campaignEvents.schedule.about", { date: formatted })
      : formatted
    return part.key === "running"
      ? t("goals.campaignEvents.schedule.running", { event: part.event, date })
      : t(`goals.campaignEvents.schedule.${part.key}`, { date })
  })

  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="campaign-events-planner-schedule"
    >
      <CalendarDays aria-hidden className="size-icon shrink-0" />
      <span>{text.join(" · ")}</span>
    </p>
  )
}
