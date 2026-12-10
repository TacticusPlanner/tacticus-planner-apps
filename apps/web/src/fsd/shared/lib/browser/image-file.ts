/** Leaves out of a capture every element marked `data-capture-ignore="true"` (`CAPTURE_IGNORE`). */
function keepInCapture(node: Node): boolean {
  return !(node instanceof HTMLElement) || node.dataset.captureIgnore !== "true"
}

/**
 * A PNG of `element` at twice its CSS size, without the parts marked `CAPTURE_IGNORE`.
 * `modern-screenshot` loads on the first capture. The size comes from the element's layout box
 * (`offsetWidth` / `offsetHeight`), not its on-screen box, so a dialog still running its open
 * animation (scaled) does not shrink the image.
 */
export async function captureElementPng(element: HTMLElement): Promise<Blob> {
  const { domToBlob } = await import("modern-screenshot")
  return domToBlob(element, {
    type: "image/png",
    scale: 2,
    width: element.offsetWidth,
    height: element.offsetHeight,
    filter: keepInCapture,
    includeStyleProperties: standardStyleProperties(element),
  })
}

/**
 * The CSS properties a capture copies onto each cloned node: every property but custom properties
 * (`--*`). The clone carries resolved values, so the theme's and Tailwind's variables (several
 * hundred, on every node) are never read; copying them made a capture take seconds on a phone.
 */
function standardStyleProperties(element: Element): string[] {
  const style = getComputedStyle(element)
  const names: string[] = []
  for (const name of style) {
    if (!name.startsWith("--")) names.push(name)
  }
  return names
}

type ShareNavigator = {
  canShare?: Navigator["canShare"]
  share?: Navigator["share"]
}

const isDomError = (error: unknown, name: string) =>
  error instanceof DOMException && error.name === name

const pngFile = (blob: Blob, fileName: string) =>
  new File([blob], fileName, { type: "image/png" })

/** The browser's share sheet takes image files (most phones, Safari, Edge on Windows). */
export function canShareImageFiles(
  navigatorLike: ShareNavigator = navigator
): boolean {
  if (typeof navigatorLike.share !== "function") return false
  try {
    return (
      navigatorLike.canShare?.({
        files: [pngFile(new Blob([], { type: "image/png" }), "image.png")],
      }) === true
    )
  } catch {
    return false
  }
}

/**
 * Opens the share sheet with `blob` as a PNG file. Resolves "cancelled" when the player closes the
 * sheet, and "needsTap" when the browser refused to open it because the press no longer counts as
 * the player's gesture (the image took too long; a second press opens it). Other failures throw.
 */
export async function shareImageFile(
  blob: Blob,
  fileName: string,
  navigatorLike: ShareNavigator = navigator
): Promise<"shared" | "cancelled" | "needsTap"> {
  if (!navigatorLike.share) throw new Error("Web Share is unavailable")
  try {
    await navigatorLike.share({ files: [pngFile(blob, fileName)] })
    return "shared"
  } catch (error) {
    if (isDomError(error, "AbortError")) return "cancelled"
    if (isDomError(error, "NotAllowedError")) return "needsTap"
    throw error
  }
}

type ClipboardLike = { write?: Clipboard["write"] } | undefined

/** The clipboard takes images (`ClipboardItem` and `clipboard.write`). */
export function canCopyImage(
  clipboard: ClipboardLike = typeof navigator === "undefined"
    ? undefined
    : navigator.clipboard
): boolean {
  return (
    typeof ClipboardItem === "function" &&
    typeof clipboard?.write === "function"
  )
}

/**
 * Copies a PNG to the clipboard. `blob` may still be rendering: Safari only allows a clipboard
 * write during the press, so the pending image goes into the `ClipboardItem` as a promise.
 */
export async function copyImage(
  blob: Blob | Promise<Blob>,
  clipboard: Pick<Clipboard, "write"> = navigator.clipboard
): Promise<void> {
  await clipboard.write([new ClipboardItem({ "image/png": blob })])
}
