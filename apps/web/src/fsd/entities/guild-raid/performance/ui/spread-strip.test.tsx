import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@/test/render"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { SpreadStrip } from "./spread-strip"

const point = (key: string, isCaller: boolean) => ({
  key,
  damage: 100,
  encounterAverage: 100,
  isCaller,
})

const marked = () =>
  screen.getByRole("img").querySelectorAll('[data-caller="true"]').length

describe("SpreadStrip", () => {
  it("rings the caller's dots beside others' hits", () => {
    render(
      <SpreadStrip
        average={100}
        locale="en"
        points={[point("a", true), point("b", false), point("c", false)]}
      />
    )
    expect(marked()).toBe(1)
  })

  it("leaves the caller's dots plain when every dot is theirs", () => {
    render(
      <SpreadStrip
        average={100}
        locale="en"
        points={[point("a", true), point("b", true)]}
      />
    )
    expect(marked()).toBe(0)
  })
})
