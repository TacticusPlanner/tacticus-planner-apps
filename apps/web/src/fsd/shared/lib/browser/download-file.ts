/** How long the object URL outlives the click. Safari and older Firefox read the blob after the click
 *  returns, so revoking it at once can save an empty file or fail; FileSaver.js waits 40 seconds. */
const REVOKE_DELAY_MS = 40_000

/**
 * Saves `blob` as a file named `fileName` through a temporary object URL and a hidden link; the
 * URL is revoked a while after the click, once the browser has read the file.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.rel = "noopener"
  link.style.display = "none"
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  }
}
