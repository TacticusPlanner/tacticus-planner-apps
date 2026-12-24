import { fireEvent, render, screen, within } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import { LevelChart } from "./level-chart"
import {
  chartScale,
  describeSeries,
  formatCompact,
  niceStep,
} from "./level-chart.model"

const levels = Array.from({ length: 10 }, (_, index) => `Lv ${index + 1}`)
const rising = levels.map((_, index) => [(index + 1) * 100])
const band = levels.map((_, index) => [(index + 1) * 100, (index + 1) * 120])

describe("level chart scale", () => {
  it("rounds steps up to 1, 2, 2.5 or 5 × 10^n", () => {
    expect(niceStep(3)).toBe(5)
    expect(niceStep(180)).toBe(200)
    expect(niceStep(2400)).toBe(2500)
    expect(niceStep(0)).toBe(1)
  })

  it("starts at zero with a nice max at or above the data", () => {
    expect(chartScale(rising, true)).toEqual({ min: 0, mid: 500, max: 1000 })
  })

  it("snaps a non-zero axis around the data so a small change stays visible", () => {
    const relic = [[295], [330], [370], [439]]
    const scale = chartScale(relic, false)
    expect(scale.min).toBeGreaterThan(0)
    expect(scale.min).toBeLessThanOrEqual(295)
    expect(scale.max).toBeGreaterThanOrEqual(439)
  })

  it("formats ticks compactly and summarises a band", () => {
    expect(formatCompact(1200, "en")).toBe("1.2K")
    expect(describeSeries(band, "en")).toEqual({
      from: "100–120",
      to: "1,000–1,200",
    })
  })
})

describe("LevelChart", () => {
  it("names an icon tick with its label as tooltip and alt text", async () => {
    render(
      <LevelChart
        title="Health"
        points={rising}
        xLabels={levels}
        xTicks={[0, 1]}
        xIcon={(index) => (index === 0 ? "/rank.png" : undefined)}
        caption="Health by level"
        data-testid="chart"
      />
    )
    const iconTick = screen.getByTestId("chart-tick-0")
    const icon = within(iconTick).getByAltText("Lv 1")
    expect(screen.getByTestId("chart-tick-1")).toHaveTextContent("Lv 2")
    fireEvent.pointerMove(icon, { pointerType: "mouse" })
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Lv 1")
  })

  it("fades the columns from dimFrom on and marks their readout", () => {
    render(
      <LevelChart
        title="Health"
        points={rising}
        xLabels={levels}
        xTicks={[0]}
        markerIndex={8}
        dimFrom={6}
        dimmedNote="above the cap"
        caption="Health by level"
        data-testid="chart"
      />
    )
    expect(screen.getByTestId("chart-dimmed")).toHaveAttribute("data-from", "6")
    expect(screen.getByTestId("chart-readout")).toHaveTextContent("Lv 9: 900")
    expect(screen.getByTestId("chart-note")).toHaveTextContent("above the cap")
    const header = screen.getByTestId("chart-header").className
    fireEvent.mouseEnter(screen.getByTestId("chart-column-2"))
    expect(screen.getByTestId("chart-readout")).toHaveTextContent("Lv 3: 300")
    // The note's line stays, empty, so the plot does not move.
    expect(screen.getByTestId("chart-note")).toBeEmptyDOMElement()
    expect(screen.getByTestId("chart-header").className).toBe(header)
  })

  it("draws no fade when dimFrom is past the last column", () => {
    render(
      <LevelChart
        title="Health"
        points={rising}
        xLabels={levels}
        xTicks={[0]}
        dimFrom={10}
        caption="Health by level"
        data-testid="chart"
      />
    )
    expect(screen.queryByTestId("chart-dimmed")).not.toBeInTheDocument()
  })

  it("draws a band as a filled area between two lines", () => {
    const { container } = render(
      <LevelChart
        title="Damage"
        points={band}
        xLabels={levels}
        xTicks={[0, 9]}
        caption="Damage grows"
      />
    )
    const paths = container.querySelectorAll("path")
    expect(paths).toHaveLength(3)
    expect(paths[0]?.getAttribute("fill")).toBe("var(--chart-1)")
  })

  it("marks the selected index and reads it out", () => {
    render(
      <LevelChart
        title="Damage"
        points={rising}
        xLabels={levels}
        xTicks={[0, 9]}
        markerIndex={3}
        markerNote="yours"
        caption="Damage grows"
        data-testid="chart"
      />
    )
    expect(screen.getByTestId("chart-marker")).toHaveAttribute(
      "data-index",
      "3"
    )
    expect(screen.getByTestId("chart-readout")).toHaveTextContent("Lv 4: 400")
    expect(screen.getByTestId("chart-note")).toHaveTextContent("yours")
  })

  it("reads out the hovered column and reports a click", () => {
    const onSelect = vi.fn()
    render(
      <LevelChart
        title="Damage"
        points={rising}
        xLabels={levels}
        xTicks={[0, 9]}
        markerIndex={0}
        onSelect={onSelect}
        caption="Damage grows"
        data-testid="chart"
      />
    )
    const column = screen.getByTestId("chart-column-6")
    fireEvent.mouseEnter(column)
    expect(screen.getByTestId("chart-readout")).toHaveTextContent("Lv 7: 700")
    fireEvent.click(column)
    expect(onSelect).toHaveBeenCalledWith(6)
  })

  it("names the figure by its caption and hides the plot", () => {
    render(
      <LevelChart
        title="Damage"
        points={rising}
        xLabels={levels}
        xTicks={[0, 9]}
        caption="Damage grows from 100 at level 1 to 1,000 at level 10."
      />
    )
    expect(
      screen.getByRole("figure", {
        name: "Damage grows from 100 at level 1 to 1,000 at level 10.",
      })
    ).toBeInTheDocument()
  })
})
