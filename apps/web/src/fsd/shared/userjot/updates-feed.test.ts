import { describe, expect, it, vi } from "vitest"

import {
  fetchLatestUpdate,
  mapUpdatesFeedItemToLatestUpdate,
} from "./updates-feed"

function feed(body: unknown, ok = true) {
  return vi.fn<typeof fetch>(
    async () => ({ ok, json: async () => body }) as unknown as Response
  )
}

describe("mapUpdatesFeedItemToLatestUpdate", () => {
  it("reads id, title, excerpt and publish date", () => {
    expect(
      mapUpdatesFeedItemToLatestUpdate({
        id: "upd_1",
        title: "  V2.8  ",
        excerpt: "Plan Survival.",
        publishedAt: "2026-12-01T10:00:00.000Z",
      })
    ).toEqual({
      id: "upd_1",
      title: "V2.8",
      excerpt: "Plan Survival.",
      publishedAtMs: Date.parse("2026-12-01T10:00:00.000Z"),
    })
  })

  it("keeps a post without text or date, with empty text and an unknown date", () => {
    const update = mapUpdatesFeedItemToLatestUpdate({ id: "upd_1", title: 7 })
    expect(update).toMatchObject({ id: "upd_1", title: "", excerpt: "" })
    expect(update?.publishedAtMs).toBeNaN()
  })

  it("cuts long text", () => {
    const update = mapUpdatesFeedItemToLatestUpdate({
      id: "upd_1",
      excerpt: "a".repeat(500),
    })
    expect(update?.excerpt).toHaveLength(300)
  })

  it.each([undefined, {}, { id: "" }, { id: 4 }, { id: "x".repeat(65) }])(
    "reads %j as no post",
    (item) => {
      expect(mapUpdatesFeedItemToLatestUpdate(item)).toBeNull()
    }
  )
})

describe("fetchLatestUpdate", () => {
  it("asks the public feed for one post, without cookies", async () => {
    const fetchImpl = feed({ items: [{ id: "upd_1" }] })

    await expect(fetchLatestUpdate("proj/1", fetchImpl)).resolves.toMatchObject(
      { id: "upd_1" }
    )
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://widget.userjot.com/widget/v2/proj%2F1/updates?limit=1",
      expect.objectContaining({ credentials: "omit", cache: "no-store" })
    )
  })

  it("reads an error response or an empty feed as no post", async () => {
    await expect(fetchLatestUpdate("proj", feed({}, false))).resolves.toBeNull()
    await expect(
      fetchLatestUpdate("proj", feed({ items: [] }))
    ).resolves.toBeNull()
  })
})
