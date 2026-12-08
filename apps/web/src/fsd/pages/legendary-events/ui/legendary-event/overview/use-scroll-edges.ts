import { useCallback, useState } from "react"

type ScrollEdges = { start: boolean; end: boolean }

/** Whether a sideways-scrolling box has more content past its start and its end edge, kept up to
 *  date as it scrolls or resizes, so the box can fade the hidden side (LE audit 3 T1). Attach
 *  `ref` to the box: a callback ref that listens while the box is mounted (React 19 cleanup). */
export function useScrollEdges<T extends HTMLElement>() {
  const [edges, setEdges] = useState<ScrollEdges>({ start: false, end: false })
  const ref = useCallback((box: T | null) => {
    if (!box) return
    const read = () => {
      const max = box.scrollWidth - box.clientWidth
      const start = box.scrollLeft > 1
      const end = box.scrollLeft < max - 1
      setEdges((previous) =>
        previous.start === start && previous.end === end
          ? previous
          : { start, end }
      )
    }
    read()
    box.addEventListener("scroll", read, { passive: true })
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(read)
    observer?.observe(box)
    if (box.firstElementChild) observer?.observe(box.firstElementChild)
    return () => {
      box.removeEventListener("scroll", read)
      observer?.disconnect()
    }
  }, [])
  return { ref, start: edges.start, end: edges.end }
}
