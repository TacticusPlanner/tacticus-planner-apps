import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { V2_SURVEY_ENDS_AT_MS, V2_SURVEY_URL } from "../../model/v2-survey"
import { V2SurveyBanner } from "./v2-survey-banner"

describe("V2SurveyBanner", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ["Date"] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("links the survey in a new tab while it is open", () => {
    vi.setSystemTime(V2_SURVEY_ENDS_AT_MS - 60 * 60_000)
    render(<V2SurveyBanner />)

    const link = screen.getByRole("link", { name: "home.survey.open" })
    expect(link).toHaveAttribute("href", V2_SURVEY_URL)
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
  })

  it("hides once the survey has closed", () => {
    vi.setSystemTime(V2_SURVEY_ENDS_AT_MS)
    render(<V2SurveyBanner />)

    expect(screen.queryByTestId("home-v2-survey")).not.toBeInTheDocument()
  })

  it("stays hidden on this device after Dismiss", async () => {
    vi.setSystemTime(V2_SURVEY_ENDS_AT_MS - 60 * 60_000)
    const { unmount } = render(<V2SurveyBanner />)

    await userEvent.click(
      screen.getByRole("button", { name: "home.survey.dismiss" })
    )
    expect(screen.queryByTestId("home-v2-survey")).not.toBeInTheDocument()

    unmount()
    render(<V2SurveyBanner />)
    expect(screen.queryByTestId("home-v2-survey")).not.toBeInTheDocument()
  })
})
