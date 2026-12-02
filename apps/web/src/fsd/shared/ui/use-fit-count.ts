import { useLayoutEffect, useRef, useState } from "react"

/**
 * How many same-width items fit in `width`, leaving room for a "+N" count when not all of them do.
 * At least one is shown, so a narrow row still says who.
 */
export function fitCount({
  width,
  total,
  itemWidth,
  gap,
  moreWidth,
}: {
  width: number
  total: number
  itemWidth: number
  gap: number
  moreWidth: number
}): number {
  if (total === 0) return 0
  const fits = (count: number) => count * itemWidth + (count - 1) * gap
  if (fits(total) <= width) return total
  let count = total - 1
  while (count > 1 && fits(count) + gap + moreWidth > width) count--
  return Math.max(1, count)
}

/**
 * Fits a row of same-width items (unit portraits) to its box: give `ref` to the row, which must be
 * able to shrink (`min-w-0 flex-1`), and render the first `count` items with `data-fit-item`, then
 * "+N" for the rest. Re-measures when the box resizes. Without a layout (tests, before mount) it
 * shows `fallback`.
 */
export function useFitCount<T extends HTMLElement>({
  total,
  gap,
  moreWidth,
  fallback,
}: {
  total: number
  /** The row's gap between items, in px. */
  gap: number
  /** The "+N" count's width, in px. */
  moreWidth: number
  fallback: number
}) {
  const ref = useRef<T>(null)
  const [count, setCount] = useState(Math.min(total, fallback))

  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const fit = () => {
      const item = box.querySelector<HTMLElement>("[data-fit-item]")
      const width = box.clientWidth
      if (width === 0 || !item || item.offsetWidth === 0) {
        setCount(Math.min(total, fallback))
        return
      }
      setCount(
        fitCount({
          width,
          total,
          itemWidth: item.offsetWidth,
          gap,
          moreWidth,
        })
      )
    }
    fit()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [total, gap, moreWidth, fallback])

  return { ref, count }
}
