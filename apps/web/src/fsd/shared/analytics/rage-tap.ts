/** A burst of taps on one control, as `rage_tap` reports it. No page text: the control is named by
 *  its test id with ids replaced, or by its kind when it has none. */
export type RageTap = {
  /** The nearest test id at or above the tapped element, ids replaced with `{id}`; null when none. */
  control: string | null
  /** The tapped element's kind: its `data-slot` (a shared UI part), else its role, else its tag. */
  controlKind: string
  isDisabled: boolean
  /** Where on the screen, in tenths of the viewport (0 left/top to 9 right/bottom). */
  xBand: number
  yBand: number
}

/** Taps on one control within this window, at least this many, count as one rage tap. */
export const RAGE_TAP_COUNT = 3
export const RAGE_TAP_WINDOW_MS = 1000

/** Elements a player taps to make something happen. A tap anywhere else (text, empty space) is not
 *  counted, so a triple click that selects a paragraph never reports. */
const INTERACTIVE = [
  "button",
  "a[href]",
  "summary",
  "label",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=option]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=radio]",
  "[data-slot$=-trigger]",
].join(",")

/** Pictures that can look tappable when they aren't: counted only outside an interactive element. */
const VISUAL = "img,svg"

/** Places where tapping fast is normal: text entry, sliders, and controls that opt out with
 *  `data-rapid-taps` (steppers, whose +/- buttons are meant to be tapped repeatedly). */
const RAPID_TAPS_EXPECTED = [
  "input",
  "textarea",
  "select",
  "[contenteditable=true]",
  "[role=slider]",
  "[role=spinbutton]",
  "[data-rapid-taps]",
].join(",")

const UUID = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi
const LONG_NUMBER = /\d{4,}/g

/** A test id with record ids taken out, so `project-picker-option-<uuid>` reads
 *  `project-picker-option-{id}`. */
export function sanitizeTestId(testId: string): string {
  return testId.replaceAll(UUID, "{id}").replaceAll(LONG_NUMBER, "{n}")
}

/** The control a tap landed on, or null when the tap doesn't count. */
export function tappedControl(target: Element): Element | null {
  if (target.closest(RAPID_TAPS_EXPECTED)) return null
  return target.closest(INTERACTIVE) ?? target.closest(VISUAL)
}

function band(position: number, size: number): number {
  if (size <= 0) return 0
  return Math.min(9, Math.max(0, Math.floor((position / size) * 10)))
}

export function describeRageTap(
  control: Element,
  clientX: number,
  clientY: number,
  viewport: { width: number; height: number }
): RageTap {
  const testId = control.closest("[data-testid]")?.getAttribute("data-testid")
  return {
    control: testId ? sanitizeTestId(testId) : null,
    controlKind:
      control.getAttribute("data-slot") ??
      control.getAttribute("role") ??
      control.tagName.toLowerCase(),
    isDisabled: control.matches(":disabled, [aria-disabled=true]"),
    xBand: band(clientX, viewport.width),
    yBand: band(clientY, viewport.height),
  }
}

/**
 * Counts taps per control and calls `onRageTap` once a control gets `RAGE_TAP_COUNT` taps within
 * `RAGE_TAP_WINDOW_MS`. One burst reports once: further taps keep it going without reporting again
 * until the control has had a quiet window.
 */
export function createRageTapDetector(onRageTap: (control: Element) => void) {
  let current: Element | null = null
  let times: number[] = []
  let reported = false

  return (control: Element, time: number) => {
    if (control !== current) {
      current = control
      times = []
      reported = false
    }
    times = times.filter((t) => time - t < RAGE_TAP_WINDOW_MS)
    if (times.length === 0) reported = false
    times.push(time)
    if (!reported && times.length >= RAGE_TAP_COUNT) {
      reported = true
      onRageTap(control)
    }
  }
}

/** Listens for rage taps on the whole document until the returned function is called. */
export function watchRageTaps(report: (tap: RageTap) => void): () => void {
  let lastPoint = { x: 0, y: 0 }
  const detect = createRageTapDetector((control) =>
    report(
      describeRageTap(control, lastPoint.x, lastPoint.y, {
        width: window.innerWidth,
        height: window.innerHeight,
      })
    )
  )
  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || !(event.target instanceof Element)) return
    const control = tappedControl(event.target)
    if (!control) return
    lastPoint = { x: event.clientX, y: event.clientY }
    detect(control, event.timeStamp)
  }
  document.addEventListener("pointerdown", onPointerDown, {
    capture: true,
    passive: true,
  })
  return () =>
    document.removeEventListener("pointerdown", onPointerDown, {
      capture: true,
    })
}
