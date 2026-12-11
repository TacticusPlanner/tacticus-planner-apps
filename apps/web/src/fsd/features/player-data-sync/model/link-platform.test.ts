import { afterEach, describe, expect, it, vi } from "vitest"

import { linkPlatform } from "./link-platform"

const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
const WINDOWS_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

function browser(platform: string, userAgent: string, maxTouchPoints = 0) {
  vi.stubGlobal("navigator", { platform, userAgent, maxTouchPoints })
}

describe("linkPlatform", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("finds Windows", () => {
    browser("Win32", WINDOWS_CHROME)
    expect(linkPlatform()).toBe("windows")
  })

  it("finds a Mac", () => {
    browser("MacIntel", MAC_SAFARI)
    expect(linkPlatform()).toBe("mac")
  })

  it("rules out iPhones and iPads, which also say Mac", () => {
    browser("iPhone", IPHONE, 5)
    expect(linkPlatform()).toBeNull()

    // iPadOS asks for the desktop site and reports a Mac, but has a touch screen.
    browser("MacIntel", MAC_SAFARI, 5)
    expect(linkPlatform()).toBeNull()
  })

  it("rules out other phones and Linux", () => {
    browser("Linux armv81", ANDROID, 5)
    expect(linkPlatform()).toBeNull()
  })
})
