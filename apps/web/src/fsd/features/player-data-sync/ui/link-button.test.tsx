import { render as rtlRender, screen } from "@testing-library/react"
import type { ReactElement } from "react"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const flags = vi.hoisted(() => ({ link: false, windows: true }))
vi.mock("@/shared/config", () => ({
  get isTacticusLinkEnabled() {
    return flags.link
  },
}))
vi.mock("@/shared/lib", () => ({
  isWindowsPlatform: () => flags.windows,
}))
vi.mock("./link-dialog", () => ({ LinkDialog: () => null }))

import { LinkButton } from "./link-button"

const render = (ui: ReactElement) =>
  rtlRender(<TooltipProvider>{ui}</TooltipProvider>)

describe("LinkButton", () => {
  afterEach(() => {
    flags.link = false
    flags.windows = true
  })

  it("renders nothing without the Link flag", () => {
    render(<LinkButton isAuthenticated />)

    expect(
      screen.queryByRole("button", { name: "link.button" })
    ).not.toBeInTheDocument()
  })

  it("shows for signed-in players on Windows with the flag", () => {
    flags.link = true
    render(<LinkButton isAuthenticated />)

    expect(
      screen.getByRole("button", { name: "link.button" })
    ).toBeInTheDocument()
  })

  it("stays hidden for guests and off Windows", () => {
    flags.link = true
    const { unmount } = render(<LinkButton isAuthenticated={false} />)
    expect(
      screen.queryByRole("button", { name: "link.button" })
    ).not.toBeInTheDocument()
    unmount()

    flags.windows = false
    render(<LinkButton isAuthenticated />)
    expect(
      screen.queryByRole("button", { name: "link.button" })
    ).not.toBeInTheDocument()
  })
})
