import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { Checkbox } from "./checkbox"
import { RadioGroup, RadioGroupItem } from "./radio-group"
import { Switch } from "./switch"

// The enlarged hit area (`::after`) reaches past the control into the rows around it. A disabled
// control can't be toggled, so its hit area must not swallow taps meant for a neighbour (REQ-299:
// the greyed-out Unlock box ate taps on the Ability row below it on iPhone).
describe("enlarged hit areas", () => {
  it("drops the checkbox hit area when disabled", () => {
    render(<Checkbox aria-label="Unlock" disabled />)

    expect(screen.getByRole("checkbox", { name: "Unlock" })).toHaveClass(
      "pointer-coarse:after:-inset-4",
      "disabled:after:hidden"
    )
  })

  it("drops the radio and switch hit areas when disabled", () => {
    render(
      <>
        <RadioGroup aria-label="Mode">
          <RadioGroupItem aria-label="Fast" disabled value="fast" />
        </RadioGroup>
        <Switch aria-label="Preview" disabled />
      </>
    )

    expect(screen.getByRole("radio", { name: "Fast" })).toHaveClass(
      "disabled:after:hidden"
    )
    expect(screen.getByRole("switch", { name: "Preview" })).toHaveClass(
      "disabled:after:hidden"
    )
  })
})
