import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { render, screen } from "@/test/render"

import { InfoPopover } from "./info-popover"

describe("InfoPopover", () => {
  it("opens on click with its heading, text and a wiki link in a new tab", async () => {
    const user = userEvent.setup()
    render(
      <InfoPopover
        data-testid="info"
        label="How it works"
        wikiHref="https://tacticus.wiki.gg/wiki/Equipment"
      >
        <p>Spares only.</p>
      </InfoPopover>
    )
    await user.click(screen.getByRole("button", { name: "How it works" }))
    expect(await screen.findByText("Spares only.")).toBeVisible()
    const link = screen.getByRole("link", { name: "Read more on the wiki" })
    expect(link).toHaveAttribute(
      "href",
      "https://tacticus.wiki.gg/wiki/Equipment"
    )
    expect(link).toHaveAttribute("target", "_blank")
  })

  it("leaves the link out without a wiki page", async () => {
    const user = userEvent.setup()
    render(
      <InfoPopover label="About it">
        <p>Text.</p>
      </InfoPopover>
    )
    await user.click(screen.getByRole("button", { name: "About it" }))
    expect(await screen.findByText("Text.")).toBeVisible()
    expect(screen.queryByRole("link")).toBeNull()
  })
})
