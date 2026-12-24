import { describe, expect, it } from "vitest"

import { needsOwnProcess } from "./shared-process"

describe("needsOwnProcess", () => {
  it.each([
    `vi.mock("@/shared/auth")`,
    `vi.spyOn(console, "error")`,
    `vi.stubGlobal("fetch", fetchMock)`,
    `vi.useFakeTimers()`,
    `vi\n  .resetModules()`,
    `// @vitest-environment jsdom`,
  ])("is true for %s", (source) => {
    expect(needsOwnProcess(source)).toBe(true)
  })

  it.each([`const onChange = vi.fn()`, `expect(add(1, 2)).toBe(3)`])(
    "is false for %s",
    (source) => {
      expect(needsOwnProcess(source)).toBe(false)
    }
  )
})
