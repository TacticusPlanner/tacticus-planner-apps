import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen } from "@/test/render"

import { useCappedRows } from "./use-capped-rows"

let i18n: I18n

beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const twelve = Array.from({ length: 12 }, (_, index) => `unit${index}`)

function List({ rows, scope }: { rows: readonly string[]; scope: string }) {
  const { shown, showAll } = useCappedRows(rows, scope)
  return (
    <>
      <ul>
        {shown.map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
      {showAll}
    </>
  )
}

describe("useCappedRows", () => {
  it("lists 10 rows, then every row after Show all", () => {
    render(<List rows={twelve} scope="alpha" />, {
      wrapper: i18nWrapper(i18n),
    })
    expect(screen.getAllByRole("listitem")).toHaveLength(10)
    fireEvent.click(screen.getByRole("button", { name: "Show all 12" }))
    expect(screen.getAllByRole("listitem")).toHaveLength(12)
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull()
  })

  it("caps the list again when its scope changes (another lane)", () => {
    const { rerender } = render(<List rows={twelve} scope="alpha" />, {
      wrapper: i18nWrapper(i18n),
    })
    fireEvent.click(screen.getByRole("button", { name: "Show all 12" }))
    rerender(<List rows={twelve} scope="beta" />)
    expect(screen.getAllByRole("listitem")).toHaveLength(10)
    rerender(<List rows={twelve} scope="alpha" />)
    expect(screen.getAllByRole("listitem")).toHaveLength(12)
  })

  it("shows a short list whole, with no button", () => {
    render(<List rows={twelve.slice(0, 4)} scope="alpha" />, {
      wrapper: i18nWrapper(i18n),
    })
    expect(screen.getAllByRole("listitem")).toHaveLength(4)
    expect(screen.queryByRole("button")).toBeNull()
  })
})
