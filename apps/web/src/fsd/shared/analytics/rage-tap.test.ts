// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  RAGE_TAP_COUNT,
  RAGE_TAP_WINDOW_MS,
  createRageTapDetector,
  describeRageTap,
  sanitizeTestId,
  tappedControl,
  watchRageTaps,
} from "./rage-tap"

function render(html: string): HTMLElement {
  document.body.innerHTML = html
  return document.body
}

function byId(id: string): Element {
  const element = document.querySelector(`#${id}`)
  if (!element) throw new Error(`No element #${id}`)
  return element
}

function tapButton() {
  byId("b").dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      isPrimary: true,
      clientX: 10,
      clientY: 10,
    })
  )
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("tappedControl", () => {
  it("finds the button around an icon, not the icon", () => {
    render('<button id="b"><svg id="icon"><path id="p"/></svg></button>')
    expect(tappedControl(byId("p"))).toBe(byId("b"))
  })

  it("counts a picture that isn't inside a control", () => {
    render('<div><img id="img" alt=""/></div>')
    expect(tappedControl(byId("img"))).toBe(byId("img"))
  })

  it("ignores text, text entry and steppers", () => {
    render(`
      <p id="text">Some text</p>
      <input id="field"/>
      <div data-rapid-taps><button id="plus">+</button></div>
      <div role="slider" id="slider"></div>`)
    expect(tappedControl(byId("text"))).toBeNull()
    expect(tappedControl(byId("field"))).toBeNull()
    expect(tappedControl(byId("plus"))).toBeNull()
    expect(tappedControl(byId("slider"))).toBeNull()
  })
})

describe("describeRageTap", () => {
  it("names the control by its nearest test id with ids replaced, never by its text", () => {
    render(`
      <div data-testid="project-picker-option-0193a1b2-3c4d-7e5f-8a9b-0c1d2e3f4a5b">
        <button id="b" data-slot="button" disabled>Secret project name</button>
      </div>`)
    const tap = describeRageTap(byId("b"), 195, 50, { width: 390, height: 844 })
    expect(tap).toEqual({
      control: "project-picker-option-{id}",
      controlKind: "button",
      isDisabled: true,
      xBand: 5,
      yBand: 0,
    })
    expect(JSON.stringify(tap)).not.toContain("Secret")
  })

  it("falls back to the role, then the tag, with no test id", () => {
    render('<span id="s" role="tab">Tab</span><a id="a" href="/x">Link</a>')
    expect(
      describeRageTap(byId("s"), 0, 0, { width: 1, height: 1 })
    ).toMatchObject({
      control: null,
      controlKind: "tab",
    })
    expect(
      describeRageTap(byId("a"), 0, 0, { width: 1, height: 1 }).controlKind
    ).toBe("a")
  })

  it("keeps the bands inside 0 to 9", () => {
    render('<button id="b"></button>')
    const tap = describeRageTap(byId("b"), 500, 900, {
      width: 390,
      height: 844,
    })
    expect([tap.xBand, tap.yBand]).toEqual([9, 9])
  })
})

describe("sanitizeTestId", () => {
  it("replaces uuids and long numbers but keeps game ids", () => {
    expect(
      sanitizeTestId(
        "raid-card-0193a1b2-3c4d-7e5f-8a9b-0c1d2e3f4a5b-blackTerminator"
      )
    ).toBe("raid-card-{id}-blackTerminator")
    expect(sanitizeTestId("shop-slot-3")).toBe("shop-slot-3")
    expect(sanitizeTestId("run-123456")).toBe("run-{n}")
  })
})

describe("createRageTapDetector", () => {
  it("reports once when a control gets 3 taps within a second", () => {
    const onRageTap = vi.fn()
    const detect = createRageTapDetector(onRageTap)
    const control = document.createElement("button")
    for (let i = 0; i < RAGE_TAP_COUNT + 2; i++) detect(control, i * 100)
    expect(onRageTap).toHaveBeenCalledTimes(1)
    expect(onRageTap).toHaveBeenCalledWith(control)
  })

  it("doesn't report slow taps or taps spread over controls", () => {
    const onRageTap = vi.fn()
    const detect = createRageTapDetector(onRageTap)
    const a = document.createElement("button")
    const b = document.createElement("button")
    detect(a, 0)
    detect(a, RAGE_TAP_WINDOW_MS / 2 + 10)
    detect(a, RAGE_TAP_WINDOW_MS + 20)
    detect(b, RAGE_TAP_WINDOW_MS + 30)
    detect(a, RAGE_TAP_WINDOW_MS + 40)
    expect(onRageTap).not.toHaveBeenCalled()
  })

  it("reports a new burst after a quiet window", () => {
    const onRageTap = vi.fn()
    const detect = createRageTapDetector(onRageTap)
    const control = document.createElement("button")
    for (const time of [0, 100, 200, 5000, 5100, 5200]) detect(control, time)
    expect(onRageTap).toHaveBeenCalledTimes(2)
  })
})

describe("watchRageTaps", () => {
  it("reports taps on the document until stopped", () => {
    render('<button id="b" data-testid="sync-button">Sync</button>')
    const report = vi.fn()
    const stop = watchRageTaps(report)
    tapButton()
    tapButton()
    tapButton()
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ control: "sync-button", controlKind: "button" })
    )

    stop()
    for (let i = 0; i < 6; i++) tapButton()
    expect(report).toHaveBeenCalledTimes(1)
  })
})
