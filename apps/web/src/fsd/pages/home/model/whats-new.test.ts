import { describe, expect, it } from "vitest"

import type { LatestUpdate } from "@/shared/userjot"

import {
  parseDismissedUpdateId,
  selectWhatsNewUpdate,
  WHATS_NEW_MAX_AGE_MS,
  whatsNewHref,
} from "./whats-new"

const NOW = Date.parse("2026-12-04T12:00:00Z")
const DAY_MS = 24 * 60 * 60_000

function update(overrides: Partial<LatestUpdate> = {}): LatestUpdate {
  return {
    id: "upd_1",
    title: "What's new in V2.8",
    excerpt: "Plan the Survival event.",
    publishedAtMs: NOW - 3 * DAY_MS,
    ...overrides,
  }
}

describe("selectWhatsNewUpdate", () => {
  it("shows a recent post nobody dismissed or opened", () => {
    expect(selectWhatsNewUpdate(update(), NOW, undefined, null)).toEqual(
      update()
    )
  })

  it("hides it once dismissed or opened on this device", () => {
    expect(selectWhatsNewUpdate(update(), NOW, "upd_1", null)).toBeNull()
    expect(selectWhatsNewUpdate(update(), NOW, undefined, "upd_1")).toBeNull()
  })

  it("shows a newer post after an older one was dismissed", () => {
    expect(selectWhatsNewUpdate(update(), NOW, "upd_0", "upd_0")).not.toBeNull()
  })

  it("shows a post for two weeks after it is published", () => {
    const edge = update({ publishedAtMs: NOW - WHATS_NEW_MAX_AGE_MS })
    expect(selectWhatsNewUpdate(edge, NOW, undefined, null)).toEqual(edge)
    expect(
      selectWhatsNewUpdate(
        update({ publishedAtMs: NOW - WHATS_NEW_MAX_AGE_MS - 1 }),
        NOW,
        undefined,
        null
      )
    ).toBeNull()
  })

  it("hides a post without a readable date, or dated in the future", () => {
    expect(
      selectWhatsNewUpdate(update({ publishedAtMs: NaN }), NOW, undefined, null)
    ).toBeNull()
    expect(
      selectWhatsNewUpdate(
        update({ publishedAtMs: NOW + DAY_MS }),
        NOW,
        undefined,
        null
      )
    ).toBeNull()
  })

  it("shows nothing without a post", () => {
    expect(selectWhatsNewUpdate(null, NOW, undefined, null)).toBeNull()
    expect(selectWhatsNewUpdate(undefined, NOW, undefined, null)).toBeNull()
  })
})

describe("whatsNewHref", () => {
  it("links the post as a changelog deep link", () => {
    expect(whatsNewHref("upd 1")).toBe("?changelog=upd+1")
  })
})

describe("parseDismissedUpdateId", () => {
  it("keeps a stored id and drops anything else", () => {
    expect(parseDismissedUpdateId("upd_1")).toBe("upd_1")
    expect(parseDismissedUpdateId("")).toBeUndefined()
    expect(parseDismissedUpdateId(true)).toBeUndefined()
  })
})
