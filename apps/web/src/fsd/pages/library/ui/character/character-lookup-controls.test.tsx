import { beforeEach, describe, expect, it, vi } from "vitest"

import { fireEvent, render, screen } from "@/test/render"

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock("@workspace/ui/lib/toast", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}))

const shareCurrentLookupUrl = vi.fn()
vi.mock("../../model/character/character-lookup-share", () => ({
  shareCurrentLookupUrl: (...args: unknown[]) => shareCurrentLookupUrl(...args),
}))

import { CharacterLookupControls } from "./character-lookup-controls"

function renderControls(props: Parameters<typeof CharacterLookupControls>[0]) {
  return render(<CharacterLookupControls {...props} />)
}

function baseProps() {
  return {
    rankStart: "Stone1" as const,
    rankEnd: "Iron1" as const,
    onRangeChange: vi.fn(),
    progressionStart: "Common:None" as const,
    progressionEnd: "Common:OneStar" as const,
    onProgressionRangeChange: vi.fn(),
    pointFive: false,
    pointFiveDisabled: false,
    onPointFiveChange: vi.fn(),
    includeOwned: false,
    includeOwnedDisabled: false,
    onIncludeOwnedChange: vi.fn(),
    onApply: vi.fn(),
    applyDisabled: false,
    isMobile: false,
  }
}

describe("CharacterLookupControls", () => {
  beforeEach(() => {
    toastSuccess.mockClear()
    toastError.mockClear()
    shareCurrentLookupUrl.mockClear()
  })

  it("renders a rank slider on desktop and calls onApply when Apply is clicked", () => {
    const props = baseProps()
    renderControls(props)

    expect(screen.getAllByRole("slider")).toHaveLength(2)
    expect(screen.queryAllByRole("combobox")).toHaveLength(2) // 2 progression selects (no picker)

    fireEvent.click(screen.getByRole("button", { name: "Apply" }))
    expect(props.onApply).toHaveBeenCalledTimes(1)
  })

  it("renders rank selects instead of a slider on mobile", () => {
    renderControls({ ...baseProps(), isMobile: true })

    expect(screen.queryAllByRole("slider")).toHaveLength(0)
    // 2 rank selects + 2 progression selects (the unit page owns the character; no picker)
    expect(screen.getAllByRole("combobox")).toHaveLength(4)
  })

  // Render order (mobile): rank start [0], rank end [1], progression start [2], progression
  // end [3] — matches the JSX order and the combobox-count assertion
  // above. RankSelect itself is generically tested (rank-select.test.tsx); these confirm
  // CharacterLookupControls computes the right options to hand it.
  it("offers the start select every rank up to and including the current end (LIB-02)", () => {
    renderControls({
      ...baseProps(),
      isMobile: true,
      rankStart: "Stone1",
      rankEnd: "Iron1",
    })

    const [startCombobox] = screen.getAllByRole("combobox")
    fireEvent.click(startCombobox!)

    const values = screen
      .getAllByRole("option")
      .map((option) => option.textContent)
    expect(values).toContain("Iron I")
    expect(values).toContain("Bronze I")
  })

  it("offers the end select every rank down to and including the current start (LIB-02/LIB-03)", () => {
    renderControls({
      ...baseProps(),
      isMobile: true,
      rankStart: "Stone1",
      rankEnd: "Iron1",
    })

    const [, endCombobox] = screen.getAllByRole("combobox")
    fireEvent.click(endCombobox!)

    const values = screen
      .getAllByRole("option")
      .map((option) => option.textContent)
    expect(values).toContain("Stone I")
  })

  it("never offers either rank select a value beyond the ladder's maximum rank", () => {
    renderControls({
      ...baseProps(),
      isMobile: true,
      rankStart: "Stone1",
      rankEnd: "Iron1",
    })

    const [startCombobox, endCombobox] = screen.getAllByRole("combobox")

    fireEvent.click(startCombobox!)
    const startValues = screen
      .getAllByRole("option")
      .map((option) => option.textContent)
    expect(startValues.at(-1)).toBe("Adamantine IIIUnconfirmed")

    fireEvent.click(startCombobox!) // close
    fireEvent.click(endCombobox!)
    const endValues = screen
      .getAllByRole("option")
      .map((option) => option.textContent)
    expect(endValues.at(-1)).toBe("Adamantine IIIUnconfirmed")
  })

  it("explains a range ending at the predicted Adamantine III", () => {
    renderControls({
      ...baseProps(),
      rankStart: "Adamantine2",
      rankEnd: "Adamantine3",
    })
    expect(screen.getByTestId("lookup-unconfirmed-note")).toHaveTextContent(
      "Adamantine III isn't in the game yet"
    )
  })

  it("adds no note to a released range", () => {
    renderControls({
      ...baseProps(),
      rankStart: "Adamantine1",
      rankEnd: "Adamantine2",
    })
    expect(
      screen.queryByTestId("lookup-unconfirmed-note")
    ).not.toBeInTheDocument()
  })

  it("toggles the point-five and include-owned switches", () => {
    const props = baseProps()
    renderControls(props)

    fireEvent.click(
      screen.getByRole("switch", { name: "Include point-five upgrades" })
    )
    expect(props.onPointFiveChange).toHaveBeenCalledWith(true)

    fireEvent.click(screen.getByRole("switch", { name: "Include my upgrades" }))
    expect(props.onIncludeOwnedChange).toHaveBeenCalledWith(true)
  })

  it("shows a success toast after sharing copies the URL", async () => {
    shareCurrentLookupUrl.mockResolvedValue("copied")
    renderControls(baseProps())

    fireEvent.click(screen.getByRole("button", { name: "Share link" }))

    await vi.waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith("Link copied to clipboard.")
    })
    expect(toastError).not.toHaveBeenCalled()
  })

  it("shows an error toast when sharing fails", async () => {
    shareCurrentLookupUrl.mockResolvedValue("error")
    renderControls(baseProps())

    fireEvent.click(screen.getByRole("button", { name: "Share link" }))

    await vi.waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        "Couldn't share or copy the link."
      )
    })
  })

  it("does not toast when the native share sheet already handled it", async () => {
    shareCurrentLookupUrl.mockResolvedValue("shared")
    renderControls(baseProps())

    fireEvent.click(screen.getByRole("button", { name: "Share link" }))

    await vi.waitFor(() => {
      expect(shareCurrentLookupUrl).toHaveBeenCalledWith(false)
    })
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })
})
