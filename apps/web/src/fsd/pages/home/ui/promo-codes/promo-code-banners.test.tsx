import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}))

import { PromoCodeBanners } from "./promo-code-banners"

describe("PromoCodeBanners", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 7, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("shows ZAPSPLANNA and copies it", async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue()
    render(<PromoCodeBanners />)

    expect(screen.getByTestId("home-promo-code-value")).toHaveTextContent(
      "ZAPSPLANNA"
    )
    await user.click(
      screen.getByRole("button", { name: "home.promoCode.copy" })
    )

    expect(writeText).toHaveBeenCalledWith("ZAPSPLANNA")
    expect(
      screen.getByRole("button", { name: "home.promoCode.copied" })
    ).toBeVisible()
  })

  it("stays hidden on this device after Dismiss", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<PromoCodeBanners />)

    await user.click(
      screen.getByRole("button", { name: "home.promoCode.dismiss" })
    )
    expect(screen.queryByTestId("home-promo-code")).not.toBeInTheDocument()

    unmount()
    render(<PromoCodeBanners />)
    expect(screen.queryByTestId("home-promo-code")).not.toBeInTheDocument()
  })

  it("is gone once the code has expired", () => {
    vi.setSystemTime(new Date(2026, 11, 14))
    render(<PromoCodeBanners />)
    expect(screen.queryByTestId("home-promo-code")).not.toBeInTheDocument()
  })
})
