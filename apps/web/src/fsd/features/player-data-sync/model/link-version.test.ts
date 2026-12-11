import { describe, expect, it, vi } from "vitest"

import { fetchLatestLinkVersion, isNewerLinkVersion } from "./link-version"

describe("isNewerLinkVersion", () => {
  it("compares x.y.z numerically", () => {
    expect(isNewerLinkVersion("0.2.0", "0.1.0")).toBe(true)
    expect(isNewerLinkVersion("0.10.0", "0.9.3")).toBe(true)
    expect(isNewerLinkVersion("1.0.0", "0.9.9")).toBe(true)
    expect(isNewerLinkVersion("0.1.1", "0.1.0")).toBe(true)
  })

  it("is false for the same or an older release", () => {
    expect(isNewerLinkVersion("0.1.0", "0.1.0")).toBe(false)
    expect(isNewerLinkVersion("0.1.0", "0.2.0")).toBe(false)
  })

  it("never flags dev builds or versions it can't read", () => {
    expect(isNewerLinkVersion("0.2.0", "0.0.0")).toBe(false)
    expect(isNewerLinkVersion("nightly", "0.1.0")).toBe(false)
    expect(isNewerLinkVersion("0.2.0", "0.1.0-dev")).toBe(false)
  })
})

const respond = (status: number, body: unknown) =>
  vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify(body), { status }))

describe("fetchLatestLinkVersion", () => {
  it("reads the version from the latest release's tag", async () => {
    const fetchImpl = respond(200, { tag_name: "v0.2.1" })

    await expect(fetchLatestLinkVersion(fetchImpl)).resolves.toBe("0.2.1")
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.github.com/repos/TacticusPlanner/tacticus-planner-link/releases/latest",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
  })

  it("gives null when GitHub fails or the tag isn't a version", async () => {
    await expect(fetchLatestLinkVersion(respond(404, {}))).resolves.toBeNull()
    await expect(
      fetchLatestLinkVersion(respond(200, { tag_name: "latest" }))
    ).resolves.toBeNull()
    await expect(
      fetchLatestLinkVersion(
        vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"))
      )
    ).resolves.toBeNull()
  })
})
