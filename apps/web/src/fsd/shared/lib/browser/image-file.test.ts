// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  canCopyImage,
  canShareImageFiles,
  copyImage,
  shareImageFile,
} from "./image-file"

const png = new Blob(["png"], { type: "image/png" })

describe("canShareImageFiles", () => {
  it("is false without Web Share", () => {
    expect(canShareImageFiles({})).toBe(false)
  })

  it("asks the browser whether it shares a PNG file", () => {
    const canShare = vi.fn(() => true)
    expect(canShareImageFiles({ share: vi.fn(), canShare })).toBe(true)
    const [data] = canShare.mock.calls[0] as unknown as [ShareData]
    expect(data.files?.[0]?.type).toBe("image/png")
  })

  it("is false when the browser shares no files", () => {
    expect(canShareImageFiles({ share: vi.fn(), canShare: () => false })).toBe(
      false
    )
  })
})

describe("shareImageFile", () => {
  it("shares the image as a named PNG file", async () => {
    const share = vi.fn(async () => {})
    await expect(shareImageFile(png, "lysander.png", { share })).resolves.toBe(
      "shared"
    )
    const [data] = share.mock.calls[0] as unknown as [ShareData]
    expect(data.files?.[0]?.name).toBe("lysander.png")
  })

  it("reads a closed sheet as cancelled", async () => {
    const share = vi.fn(async () => {
      throw new DOMException("closed", "AbortError")
    })
    await expect(shareImageFile(png, "x.png", { share })).resolves.toBe(
      "cancelled"
    )
  })

  it("asks for another press when the gesture expired", async () => {
    const share = vi.fn(async () => {
      throw new DOMException("no gesture", "NotAllowedError")
    })
    await expect(shareImageFile(png, "x.png", { share })).resolves.toBe(
      "needsTap"
    )
  })

  it("throws any other failure", async () => {
    const share = vi.fn(async () => {
      throw new TypeError("bad data")
    })
    await expect(shareImageFile(png, "x.png", { share })).rejects.toThrow(
      "bad data"
    )
  })
})

describe("copyImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("is unavailable without ClipboardItem", () => {
    vi.stubGlobal("ClipboardItem", undefined)
    expect(canCopyImage({ write: vi.fn() })).toBe(false)
  })

  it("writes the pending image as a PNG clipboard item", async () => {
    class FakeClipboardItem {
      readonly items: Record<string, Blob | Promise<Blob>>
      constructor(items: Record<string, Blob | Promise<Blob>>) {
        this.items = items
      }
    }
    vi.stubGlobal("ClipboardItem", FakeClipboardItem)
    const write = vi.fn(async () => {})
    expect(canCopyImage({ write })).toBe(true)

    const pending = Promise.resolve(png)
    await copyImage(pending, { write })

    const [items] = write.mock.calls[0] as unknown as [FakeClipboardItem[]]
    expect(items[0]?.items["image/png"]).toBe(pending)
  })
})
