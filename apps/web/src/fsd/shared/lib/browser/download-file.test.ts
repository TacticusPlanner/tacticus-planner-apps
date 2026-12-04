// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { downloadBlob } from "./download-file"

describe("downloadBlob", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("clicks a hidden link to the blob, then removes it and revokes the URL a while later", () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => "blob:export")
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL })
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})

    downloadBlob(new Blob(["{}"]), "export.json")

    expect(click).toHaveBeenCalledTimes(1)
    const clicked = click.mock.contexts[0] as HTMLAnchorElement | undefined

    expect(clicked?.getAttribute("href")).toBe("blob:export")
    expect(clicked?.download).toBe("export.json")
    expect(clicked?.isConnected).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:export")
  })

  it("still removes the link and revokes the URL when the click throws", () => {
    vi.useFakeTimers()
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: () => "blob:export",
      revokeObjectURL,
    })
    const error = new Error("blocked")
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {
        throw error
      })

    expect(() => downloadBlob(new Blob(["{}"]), "export.json")).toThrow(error)

    const clicked = click.mock.contexts[0] as HTMLAnchorElement | undefined
    expect(clicked?.isConnected).toBe(false)
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:export")
  })
})
