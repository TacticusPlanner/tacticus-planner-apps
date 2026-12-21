import { act, render } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import {
  applyDocumentHead,
  canonicalUrl,
  usePageHead,
  usePageHeadOverride,
} from "./page-head"
import type { PageHead } from "./page-head"

function Page({ head }: { head: PageHead | undefined }) {
  usePageHead(head)
  return null
}

function Shell() {
  const override = usePageHeadOverride()
  return <p data-testid="title">{override?.title ?? "section"}</p>
}

describe("usePageHead", () => {
  it("lets the page's own title win while it is mounted", () => {
    const { getByTestId, rerender } = render(
      <>
        <Shell />
        <Page head={{ title: "Cyrus" }} />
      </>
    )
    expect(getByTestId("title").textContent).toBe("Cyrus")

    rerender(<Shell />)
    expect(getByTestId("title").textContent).toBe("section")
  })

  it("declares nothing while the page has nothing to say", () => {
    const { getByTestId } = render(
      <>
        <Shell />
        <Page head={undefined} />
      </>
    )
    expect(getByTestId("title").textContent).toBe("section")
  })
})

describe("canonicalUrl", () => {
  it("joins the site and the path, without a doubled slash", () => {
    expect(canonicalUrl("https://new.example.app/", "/library/items")).toBe(
      "https://new.example.app/library/items"
    )
    expect(canonicalUrl(undefined, "/library")).toBeUndefined()
  })
})

describe("applyDocumentHead", () => {
  it("writes the title, one canonical link and the robots meta", () => {
    act(() => {
      applyDocumentHead(document, {
        title: "Cyrus | Tacticus Planner",
        canonical: "https://new.example.app/library/characters/astarCyrus",
      })
      applyDocumentHead(document, {
        title: "Page not found | Tacticus Planner",
        canonical: "https://new.example.app/nope",
        noindex: true,
      })
    })

    expect(document.title).toBe("Page not found | Tacticus Planner")
    const links = document.head.querySelectorAll('link[rel="canonical"]')
    expect(links).toHaveLength(1)
    expect(links[0]?.getAttribute("href")).toBe("https://new.example.app/nope")
    expect(
      document.head
        .querySelector('meta[name="robots"]')
        ?.getAttribute("content")
    ).toBe("noindex, follow")
  })
})
