import { beforeEach, describe, expect, it, vi } from "vitest"

import { act, renderHook, waitFor } from "@/test/render"

import { usePlanPreference } from "./use-plan-preference"

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.method === "GET" ? api.get() : api.put(call.body)
    ),
  }
})

const stored = {
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences: ["LegendaryEventShowPaidOptions"],
  revision: 3,
}

beforeEach(() => {
  api.get.mockReset().mockResolvedValue(stored)
  api.put
    .mockReset()
    .mockImplementation((body: typeof stored) =>
      Promise.resolve({ ...body, revision: body.revision + 1 })
    )
})

const renderSetting = () =>
  renderHook(() => usePlanPreference("PlanRaidableOnly"), {
    auth: { authenticated: true },
  })

describe("usePlanPreference", () => {
  it("saves two quick changes in turn and ends on the last one", async () => {
    const { result } = renderSetting()

    await act(async () => {
      await Promise.all([
        result.current.setOn(true),
        result.current.setOn(false),
      ])
    })

    expect(api.put.mock.calls.map(([body]) => body)).toEqual([
      {
        ...stored,
        preferences: ["LegendaryEventShowPaidOptions", "PlanRaidableOnly"],
      },
      { ...stored, revision: 4 },
    ])
    expect(result.current.on).toBe(false)
  })

  it("shows the picked value while saving and the stored one after a failure", async () => {
    let fail: (error: Error) => void = () => {}
    api.put.mockReturnValue(
      new Promise((_, reject) => {
        fail = reject
      })
    )
    const { result } = renderSetting()

    let saving: Promise<void> = Promise.resolve()
    act(() => {
      saving = result.current.setOn(true)
    })
    expect(result.current.on).toBe(true)

    await waitFor(() => expect(api.put).toHaveBeenCalled())
    await act(async () => {
      fail(new Error("network"))
      await expect(saving).rejects.toThrow("network")
    })
    expect(result.current.on).toBe(false)
  })
})
