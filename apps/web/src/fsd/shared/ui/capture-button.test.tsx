import { createRef } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { render, screen, waitFor } from "@/test/render"

const domToBlob = vi.fn()
vi.mock("modern-screenshot", () => ({
  domToBlob: (...args: unknown[]) => domToBlob(...args),
}))
const downloadBlob = vi.fn()
vi.mock("../lib/browser/download-file", () => ({
  downloadBlob: (...args: unknown[]) => downloadBlob(...args),
}))
const toastError = vi.fn()
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { error: (...args: unknown[]) => toastError(...args) },
}))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { CaptureButton } from "./capture-button"

describe("CaptureButton", () => {
  beforeEach(() => {
    domToBlob.mockReset()
    downloadBlob.mockReset()
    toastError.mockReset()
  })

  it("captures its card and leaves itself out", async () => {
    const png = new Blob(["png"], { type: "image/png" })
    domToBlob.mockResolvedValue(png)
    const target = createRef<HTMLDivElement>()
    render(
      <div ref={target}>
        <h2>Magnus</h2>
        <CaptureButton
          fileName="magnus"
          label="Save Magnus as an image"
          target={target}
        />
      </div>
    )
    const button = screen.getByRole("button", {
      name: "Save Magnus as an image",
    })

    await userEvent.click(button)

    await waitFor(() =>
      expect(downloadBlob).toHaveBeenCalledWith(png, "magnus.png")
    )
    const [element, options] = domToBlob.mock.calls[0] as [
      HTMLElement,
      { filter: (node: Node) => boolean },
    ]
    expect(element).toBe(target.current)
    expect(options.filter(button)).toBe(false)
    expect(options.filter(screen.getByRole("heading"))).toBe(true)
  })

  it("shows a toast when the capture fails", async () => {
    domToBlob.mockRejectedValue(new Error("tainted canvas"))
    const target = createRef<HTMLDivElement>()
    render(
      <div ref={target}>
        <CaptureButton fileName="x" label="Save" target={target} />
      </div>
    )

    await userEvent.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("capture.failed")
    )
  })
})
