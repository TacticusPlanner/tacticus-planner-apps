import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen } from "@/test/render"

import { BattleMap } from "./battle-map"

let i18n: I18n

function Harness({ isMobile, mapId }: { isMobile: boolean; mapId: string }) {
  return (
    <BattleMap
      alt="Map of Alpha battle 1"
      isMobile={isMobile}
      mapId={mapId}
      spawnPointsSet={0}
    />
  )
}

const renderMap = (isMobile: boolean, mapId: string) =>
  render(<Harness isMobile={isMobile} mapId={mapId} />, {
    wrapper: i18nWrapper(i18n),
  })

describe("BattleMap", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows the battle's map with its alt text on desktop, lazily loaded", () => {
    renderMap(false, "LE1_26")
    const image = screen.getByRole("img", { name: "Map of Alpha battle 1" })
    expect(image).toHaveAttribute(
      "src",
      expect.stringMatching(/\/curated\/boards_large\/LE1_26\.webp$/)
    )
    expect(image).toHaveAttribute("loading", "lazy")
  })

  it("always shows the map on mobile, with no Map disclosure, across battles", () => {
    const { rerender } = renderMap(true, "LE1_26")
    expect(screen.queryByRole("button", { name: "Map" })).toBeNull()
    expect(screen.getByTestId("battle-map-image")).toHaveAttribute(
      "data-map",
      "LE1_26"
    )

    rerender(<Harness isMobile mapId="LE1_27" />)
    expect(screen.getByTestId("battle-map-image")).toHaveAttribute(
      "data-map",
      "LE1_27"
    )
  })

  it("shows Map not available for a map with no image and on a load error", () => {
    const { unmount } = renderMap(false, "Not_A_Board")
    expect(screen.getByTestId("battle-map-unavailable")).toHaveTextContent(
      "Map not available"
    )
    unmount()

    renderMap(false, "LE1_26")
    fireEvent.error(screen.getByRole("img", { name: "Map of Alpha battle 1" }))
    expect(screen.getByTestId("battle-map-unavailable")).toHaveTextContent(
      "Map not available"
    )
  })
})
