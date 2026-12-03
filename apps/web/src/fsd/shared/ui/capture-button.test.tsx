import { createRef } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { render, screen, waitFor } from "@/test/render"

const domToPng = vi.fn()
vi.mock("modern-screenshot", () => ({
  domToPng: (...args: unknown[]) => domToPng(...args),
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
    domToPng.mockReset()
    toastError.mockReset()
  })

  it("captures its card and leaves itself out", async () => {
    domToPng.mockResolvedValue("data:image/png;base64,AA==")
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

    await waitFor(() => expect(domToPng).toHaveBeenCalledOnce())
    const [element, options] = domToPng.mock.calls[0] as [
      HTMLElement,
      { filter: (node: Node) => boolean },
    ]
    expect(element).toBe(target.current)
    expect(options.filter(button)).toBe(false)
    expect(options.filter(screen.getByRole("heading"))).toBe(true)
  })

  it("shows a toast when the capture fails", async () => {
    domToPng.mockRejectedValue(new Error("tainted canvas"))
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
