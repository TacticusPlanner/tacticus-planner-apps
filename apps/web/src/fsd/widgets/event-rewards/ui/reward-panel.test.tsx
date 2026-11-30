import { describe, expect, it } from "vitest"

import { render, screen } from "@/test/render"

import type { EventRewardFormat } from "../model/use-event-reward-format"
import { CompactRewards, RewardText } from "./reward-panel"

const format: EventRewardFormat = {
  reward: (type) =>
    type === "points"
      ? { label: "Event points", iconUrl: "points.webp" }
      : { label: "Stat Boost" },
  currencyIcon: () => undefined,
  number: (value) => String(value),
}

describe("RewardText", () => {
  it("names each reward in a hint inside CompactRewards, unless it has no icon", () => {
    render(
      <CompactRewards>
        <RewardText
          format={format}
          rewards={[
            { type: "points", min: 76, max: 76 },
            { type: "boost", min: 1, max: 1 },
          ]}
        />
      </CompactRewards>
    )
    expect(
      screen.getByRole("button", { name: "76 Event points" })
    ).not.toHaveTextContent("Event points")
    // A reward with no icon would be a bare number, so it keeps its name.
    expect(screen.getByText("Stat Boost")).toBeInTheDocument()
  })

  it("names every reward outside CompactRewards", () => {
    render(
      <RewardText
        format={format}
        rewards={[{ type: "points", min: 76, max: 76 }]}
      />
    )
    expect(screen.getByText("Event points")).toBeInTheDocument()
  })
})
