import type { HistoryLineStyle } from "../../model/history-view"

type Drawn = {
  /** The line's colour as a text class; the drawing uses `currentColor`. */
  className: string
  width: number
  dash?: string
}

/** Lines differ by width or dash as well as colour. The top three's colours are checked for colour blindness. */
export const LINE_STYLE: Record<HistoryLineStyle, Drawn> = {
  primary: { className: "text-primary", width: 3 },
  0: { className: "text-chart-2", width: 3 },
  1: { className: "text-chart-3", width: 3, dash: "14 6" },
  2: { className: "text-chart-6", width: 3, dash: "1 7" },
  median: { className: "text-foreground", width: 2, dash: "6 5" },
  other: { className: "text-muted-foreground opacity-30", width: 1 },
}
