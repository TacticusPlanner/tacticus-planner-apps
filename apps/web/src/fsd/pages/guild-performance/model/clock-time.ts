import { dateTimeFormat } from "@/shared/lib"

/** A time of day ("14:02"), with the date when it was not on `nowMs`'s day. */
export function clockTime(epochMs: number, nowMs: number, locale: string) {
  const at = new Date(epochMs)
  const today = at.toDateString() === new Date(nowMs).toDateString()
  return dateTimeFormat(locale, {
    ...(today ? {} : { month: "short", day: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
  }).format(at)
}
