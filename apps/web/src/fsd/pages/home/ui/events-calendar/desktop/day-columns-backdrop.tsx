/**
 * Faint day columns drawn behind the Gantt grid, so the seven days read apart even where no bar marks
 * them; today's column takes the primary tint. Fills its nearest positioned ancestor, so the header and
 * lanes drawn over it must be positioned (`relative`) to paint on top.
 */
export function DayColumnsBackdrop({
  dates,
  todayIso,
}: {
  dates: string[]
  todayIso: string
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 grid grid-cols-7 gap-2"
      data-testid="events-calendar-day-columns"
    >
      {dates.map((date) => (
        <div
          className="rounded-md bg-muted/50 data-[today=true]:bg-primary/10"
          data-testid="events-calendar-day-column"
          data-today={date === todayIso}
          key={date}
        />
      ))}
    </div>
  )
}
