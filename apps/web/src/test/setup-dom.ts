// Setup for files that run in jsdom: matchers, Testing Library and the browser APIs jsdom lacks.
import "@testing-library/jest-dom/vitest"

import { cleanup, configure } from "@testing-library/react"
import { afterEach, vi } from "vitest"

// The file, not the `@/shared/lib` barrel: loading the barrel here would load modules (such as
// react-i18next users) before a test file's `vi.mock` of their dependencies applies. Keep the app
// imports here minimal: a change to any module they reach makes `vitest --changed` run every test.
import { unsavedPreferences } from "@/shared/lib/browser/unsaved-preferences"

import "./i18n-instance"

// Reads go through a real (fake-)IndexedDB, so `findBy*` waits on async storage; the 1 s default
// is too tight when the whole suite runs in parallel.
configure({ asyncUtilTimeout: 3000 })

// jsdom lacks these APIs that Radix UI primitives (slider, popover, etc.) rely on.
if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
// Always replaced, though jsdom 31.3+ has its own: tests change the answer through this mock.
window.matchMedia = vi.fn().mockImplementation((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  addListener: vi.fn(),
  removeListener: vi.fn(),
  dispatchEvent: vi.fn(),
}))
// jsdom lacks this, though the DOM types declare it.
const jsdomElement: Partial<Pick<HTMLElement, "scrollIntoView">> =
  window.HTMLElement.prototype
jsdomElement.scrollIntoView ??= vi.fn()
// Always replaced: jsdom 31.3+ throws NotFoundError for any pointer but the mouse's, and events fired
// by tests carry pointerId 0, which vaul's drawers try to capture.
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
window.HTMLElement.prototype.releasePointerCapture = vi.fn()
window.HTMLElement.prototype.setPointerCapture = vi.fn()
// jsdom defines scrollTo but only logs "Not implemented".
window.scrollTo = vi.fn()
// jsdom 31+ applies stylesheets to computed styles, so vaul's injected `animation-name` on a closing
// drawer now reaches Radix Presence, which then waits for an `animationend` jsdom never fires and
// leaves the closed drawer mounted. Tests don't animate, as with reduced motion.
const noMotion = document.createElement("style")
noMotion.textContent =
  "*, *::before, *::after { animation: none !important; transition: none !important; }"
document.head.append(noMotion)

// Registered after setup.ts's hook, so it runs first (after-hooks run in reverse): unmount before
// the databases are reset.
afterEach(() => {
  cleanup()
  window.localStorage.clear()
  unsavedPreferences.clear()
})
