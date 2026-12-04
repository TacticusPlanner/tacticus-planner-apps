// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ReadState } from "@/shared/lib"

type State = ReadState<unknown>

const retry = () => {}
const ready = (data: unknown): State => ({ status: "ready", data, retry })
const loading: State = { status: "loading", retry }
const failed: State = { status: "error", retry }

/** Each read the hook makes, by name; a test overrides the ones it is about. */
const reads = vi.hoisted(() => ({ current: new Map<string, unknown>() }))
const read = (name: string) => reads.current.get(name) as State

vi.mock("@/shared/local-data", () => ({
  usePlayerChunk: (name: string) => read(name),
  useCatalogDataset: (name: string) => read(`catalog:${name}`),
  toById: () => new Map(),
}))
vi.mock("@/shared/player-data-status", () => ({
  usePlayerDataStatus: () => ({ lastSyncedAt: null }),
}))
vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { key: string }) => options.key,
}))
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  useQueryReadState: (key: string) => read(key),
}))
vi.mock("@/entities/goal", () => ({
  goalQueries: {
    list: (archived: boolean) => ({
      key: archived ? "query:archivedGoals" : "query:goals",
    }),
  },
}))
vi.mock("@/entities/project", () => ({
  projectQueries: { list: () => ({ key: "query:projects" }) },
}))
vi.mock("@/entities/team", () => ({
  teamQueries: { list: () => ({ key: "query:teams" }) },
}))
vi.mock("@/entities/player-data-override", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/player-data-override")>()),
  campaignEventProgressQueries: {
    current: () => ({ key: "query:eventOverrides" }),
  },
  battleProgressQueries: { current: () => ({ key: "query:battleOverrides" }) },
}))

import { useExportInputs } from "./use-export-inputs"

beforeEach(() => {
  reads.current = new Map<string, unknown>([
    ["characters", ready([])],
    ["mows", ready([])],
    ["inventory-shards", ready([])],
    ["inventory-upgrades", ready([])],
    ["inventory-items", ready([])],
    ["inventory", ready(null)],
    ["campaign-progress", ready([])],
    ["campaign-events-progress", ready([])],
    ["catalog:characters", ready(new Map())],
    ["catalog:mows", ready(new Map())],
    ["catalog:upgrades", ready(new Map())],
    ["catalog:equipment", ready(new Map())],
    ["catalog:campaign-definitions", ready([])],
    ["catalog:campaign-battles", ready([])],
    ["query:goals", ready({ goals: [] })],
    ["query:archivedGoals", ready({ goals: [] })],
    ["query:projects", ready({ projects: [] })],
    ["query:teams", ready({ teams: [] })],
    ["query:eventOverrides", ready({ progress: [] })],
    ["query:battleOverrides", ready({ battles: [] })],
  ])
})

describe("useExportInputs", () => {
  it("reads a roster as never synced only once the characters read found nothing", () => {
    reads.current.set("characters", ready(null))
    const { result } = renderHook(() => useExportInputs())
    expect(result.current.rosterSynced).toBe(false)
  })

  it.each(["collection", "inventory", "campaignProgress"] as const)(
    "keeps %s while the characters read loads, showing it as loading",
    (section) => {
      reads.current.set("characters", loading)
      const { result } = renderHook(() => useExportInputs())
      expect(result.current.rosterSynced).toBe(true)
      expect(result.current.status[section]).toBe("loading")
    }
  )

  it.each(["collection", "inventory", "campaignProgress"] as const)(
    "keeps %s when the characters read fails, showing the failure",
    (section) => {
      reads.current.set("characters", failed)
      const { result } = renderHook(() => useExportInputs())
      expect(result.current.rosterSynced).toBe(true)
      expect(result.current.status[section]).toBe("error")
    }
  )

  it("fails Campaign progress when saved event progress fails to load", () => {
    reads.current.set("query:eventOverrides", failed)
    const { result } = renderHook(() => useExportInputs())
    expect(result.current.status.campaignProgress).toBe("error")
  })

  it("still exports Campaign progress, without medals, when per-battle medals fail to load", () => {
    reads.current.set("query:battleOverrides", failed)
    const { result } = renderHook(() => useExportInputs())
    expect(result.current.status.campaignProgress).toBe("ready")
    expect(result.current.inputs.campaigns.battleOverrides).toBeNull()
  })
})
