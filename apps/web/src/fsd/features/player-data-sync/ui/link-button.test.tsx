import { fireEvent, render as rtlRender, screen } from "@testing-library/react"
import type { ReactElement } from "react"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const flags = vi.hoisted(() => ({
  link: false,
  platform: "windows" as "windows" | "mac" | null,
}))
vi.mock("@/shared/config", () => ({
  get isTacticusLinkEnabled() {
    return flags.link
  },
}))
vi.mock("../model/link-platform", () => ({
  linkPlatform: () => flags.platform,
}))
vi.mock("./link-dialog", () => ({ LinkDialog: () => null }))
const captureEvent = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent }),
}))

import { LinkButton } from "./link-button"

const render = (ui: ReactElement) =>
  rtlRender(<TooltipProvider>{ui}</TooltipProvider>)

describe("LinkButton", () => {
  afterEach(() => {
    flags.link = false
    flags.platform = "windows"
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

  it("reports the dialog opening with the platform", () => {
    flags.link = true
    flags.platform = "mac"
    render(<LinkButton isAuthenticated />)

    fireEvent.click(screen.getByRole("button", { name: "link.button" }))

    expect(captureEvent).toHaveBeenCalledWith({
      type: "link_dialog_opened",
      platform: "mac",
    })
  })

  it("shows on a Mac too, where the dialog offers the upload", () => {
    flags.link = true
    flags.platform = "mac"
    render(<LinkButton isAuthenticated />)

    expect(
      screen.getByRole("button", { name: "link.button" })
    ).toBeInTheDocument()
  })

  it("stays hidden for guests and off Windows and Mac", () => {
    flags.link = true
    const { unmount } = render(<LinkButton isAuthenticated={false} />)
    expect(
      screen.queryByRole("button", { name: "link.button" })
    ).not.toBeInTheDocument()
    unmount()

    flags.platform = null
    render(<LinkButton isAuthenticated />)
    expect(
      screen.queryByRole("button", { name: "link.button" })
    ).not.toBeInTheDocument()
  })
})
