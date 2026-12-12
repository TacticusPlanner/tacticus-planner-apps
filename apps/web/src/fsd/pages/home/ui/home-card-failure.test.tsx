import { act } from "react"
import { render, screen } from "@/test/render"
import { afterEach, describe, expect, it } from "vitest"

import {
  recordLocalReadFailure,
  recordLocalReadSuccess,
  resetLocalReadFailures,
} from "@/shared/local-data/local-read-failures"

import { HomeCardFailure } from "./home-card-failure"

afterEach(() => {
  resetLocalReadFailures()
})

describe("HomeCardFailure", () => {
  it("keeps the plain line when no local read is failing (a server failure)", () => {
    render(
      <HomeCardFailure
        data-testid="card-error"
        message="Couldn't load today's raids."
      />
    )

    expect(screen.getByTestId("card-error")).toHaveTextContent(
      "Couldn't load today's raids."
    )
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("offers Retry and Reset local data while a local read is failing", async () => {
    render(
      <HomeCardFailure
        data-testid="card-error"
        message="Couldn't load Legendary Events."
      />
    )

    act(() => recordLocalReadFailure("catalog:lres", new Error("broken")))
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible()
    expect(
      await screen.findByRole("button", { name: "Reset local data" })
    ).toBeVisible()

    act(() => recordLocalReadSuccess("catalog:lres"))
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
