import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatEventCountdown, formatShortDate } from "@/shared/lib"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { lysanderEvent, utharEvent } from "@/test/fixtures/legendary-events"

const events = vi.hoisted(() => ({
  state: { status: "loading" } as unknown,
}))
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  useLegendaryEvents: () => events.state,
}))
const flags = vi.hoisted(() => ({ enabled: [] as string[] }))
const hidden = vi.hoisted(() => ({ paths: [] as string[] }))
vi.mock("./use-hidden-guild-raid-paths", () => ({
  useHiddenGuildRaidPaths: () => hidden.paths,
}))
vi.mock("@/shared/feature-flags", () => ({
  useEnabledFeatureFlags: () => flags.enabled,
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) =>
    ({ astarLysander: "Lysander", votanUthar: "Uthar" })[id] ?? id,
}))

import { useNavItems } from "./use-nav-items"

// Both fixtures run on 2026-09-02: Lysander's real 2026-08-30 start and Uthar's pinned future
// start are moved onto the same day so two events are active at once.
const NOW = Date.parse("2026-09-02T12:00:00Z")
const uthar = {
  ...utharEvent,
  eventStageStartDatesUtc: ["2026-09-01T00:00:00Z"],
}

async function renderNavItems() {
  const i18n = await createTestI18n("en")
  const { result } = renderHook(() => useNavItems(), {
    wrapper: i18nWrapper(i18n),
  })
  return result.current
}

function legendaryEventsChildren(items: ReturnType<typeof useNavItems>) {
  return items.find((item) => item.path === "/legendary-events")?.children
}

const localDate = (iso: string) => formatShortDate(iso, "en", NOW)
const countdown = (iso: string, nowMs: number) =>
  formatEventCountdown(Date.parse(iso), nowMs, "en")

const STATIC_CHILDREN = [
  "/legendary-events",
  "/legendary-events/master-table",
  "/legendary-events/tier-list",
]

describe("useNavItems", () => {
  beforeEach(() => {
    events.state = { status: "loading", retry: vi.fn(), nowMs: NOW }
    flags.enabled = []
    hidden.paths = []
  })

  it("lists All events, Master table and Tier List, then two active events by run start", async () => {
    events.state = {
      status: "ready",
      data: [uthar, lysanderEvent],
      retry: vi.fn(),
      nowMs: NOW,
    }
    const children = legendaryEventsChildren(await renderNavItems())

    expect(children?.map((child) => child.path)).toEqual([
      "/legendary-events",
      "/legendary-events/master-table",
      "/legendary-events/tier-list",
      "/legendary-events/astarLysander",
      "/legendary-events/votanUthar",
    ])
    expect(children?.[0]).toMatchObject({
      labelKey: "legendaryEvents.tabs.allEvents",
      isLandingPage: true,
    })
    expect(children?.[1]).toMatchObject({
      labelKey: "legendaryEvents.tabs.masterTable",
    })
    expect(children?.[2]).toMatchObject({
      labelKey: "legendaryEvents.tabs.tierList",
    })
    expect(children?.[3]).toMatchObject({
      label: "Lysander",
      // The run's end, in the device timezone like the page.
      description: `Ends ${localDate("2026-09-06T00:00:00Z")} · in ${countdown("2026-09-06T00:00:00Z", NOW)}`,
      iconSrc: expect.stringContaining("astar_lysander"),
    })
  })

  it("lists upcoming and archived events after the active ones, each with its lifecycle", async () => {
    // Uthar archived (all three runs over), Lysander upcoming before its 2026-08-30 start.
    events.state = {
      status: "ready",
      data: [
        lysanderEvent,
        {
          ...utharEvent,
          eventStageStartDatesUtc: [
            "2025-05-04T00:00:00Z",
            "2025-09-07T00:00:00Z",
            "2026-01-04T00:00:00Z",
          ],
        },
      ],
      retry: vi.fn(),
      nowMs: Date.parse("2026-08-01T00:00:00Z"),
    }
    const children = legendaryEventsChildren(await renderNavItems())

    expect(children?.map((child) => child.path)).toEqual([
      "/legendary-events",
      "/legendary-events/master-table",
      "/legendary-events/tier-list",
      "/legendary-events/astarLysander",
      "/legendary-events/votanUthar",
    ])
    expect(children?.[3]).toMatchObject({
      label: "Lysander",
      description: `Starts ${localDate("2026-08-30T00:00:00Z")} · in ${countdown("2026-08-30T00:00:00Z", Date.parse("2026-08-01T00:00:00Z"))}`,
    })
    expect(children?.[4]).toMatchObject({
      label: "Uthar",
      description: "Past Legendary Event with your synced progress",
    })
  })

  it("points the phone bar's LE slot at the running event, or nowhere special when none runs", async () => {
    const liveEntry = (items: ReturnType<typeof useNavItems>) =>
      items.find((item) => item.path === "/legendary-events")?.liveEntryPath

    // Two running: the earlier start (Lysander, 2026-08-30) wins.
    events.state = {
      status: "ready",
      data: [uthar, lysanderEvent],
      retry: vi.fn(),
      nowMs: NOW,
    }
    expect(liveEntry(await renderNavItems())).toBe(
      "/legendary-events/astarLysander"
    )

    // Before Lysander's start nothing runs, so the slot keeps All events.
    events.state = {
      status: "ready",
      data: [lysanderEvent],
      retry: vi.fn(),
      nowMs: Date.parse("2026-08-01T00:00:00Z"),
    }
    expect(liveEntry(await renderNavItems())).toBeUndefined()
  })

  it("keeps only the static children while the read is pending or failed", async () => {
    expect(
      legendaryEventsChildren(await renderNavItems())?.map(
        (child) => child.path
      )
    ).toEqual(STATIC_CHILDREN)

    events.state = { status: "error", retry: vi.fn(), nowMs: NOW }
    expect(
      legendaryEventsChildren(await renderNavItems())?.map(
        (child) => child.path
      )
    ).toEqual(STATIC_CHILDREN)
  })

  it("lists My Game's Incursions child", async () => {
    const myGameChildren = (
      items: Awaited<ReturnType<typeof renderNavItems>>
    ) =>
      items
        .find((item) => item.path === "/my-game")
        ?.children?.map((child) => child.path)

    expect(myGameChildren(await renderNavItems())).toContain(
      "/my-game/incursions"
    )
  })

  it("lists the Guild Raid pages under Guild", async () => {
    const guild = (await renderNavItems())
      .find((item) => item.path === "/guild")
      ?.children?.map((child) => child.path)

    expect(guild).toEqual(
      expect.arrayContaining([
        "/guild/members",
        "/guild/raid/damage",
        "/guild/raid/leaderboard",
        "/guild/raid/loops",
      ])
    )
  })

  it("drops the Guild Raid pages the guild hides from the caller's role", async () => {
    hidden.paths = ["/guild/raid/loops"]

    const guild = (await renderNavItems())
      .find((item) => item.path === "/guild")
      ?.children?.map((child) => child.path)

    expect(guild).toContain("/guild/raid/damage")
    expect(guild).not.toContain("/guild/raid/loops")
  })

  it("leaves every other section untouched", async () => {
    const items = await renderNavItems()
    expect(items.find((item) => item.path === "/plan")?.children).toHaveLength(
      7
    )
  })
})
