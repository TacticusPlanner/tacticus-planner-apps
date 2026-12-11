import { describe, expect, it, vi } from "vitest"

import { checkLink, readGameFileFromLink } from "./link-client"

type Route = (url: string) => Response | Promise<Response>

function fakeFetch(route: Route) {
  return vi.fn<typeof fetch>((input) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url
    return Promise.resolve(route(url))
  })
}

const linkStatus = (userProgression: unknown) =>
  Response.json({
    linkVersion: "0.1.0",
    gameFolderFound: true,
    userProgression,
  })

describe("readGameFileFromLink", () => {
  it("reads the file from the first port that answers as Link", async () => {
    const fetchImpl = fakeFetch((url) => {
      if (url.startsWith("http://127.0.0.1:47823")) {
        throw new TypeError("Failed to fetch")
      }
      if (url === "http://127.0.0.1:47824/v1/status") {
        return linkStatus({ size: 2, sha256: "ab" })
      }
      if (url === "http://127.0.0.1:47824/v1/files/user-progression") {
        return new Response("{}", {
          headers: {
            "X-File-Modified-At": "2026-12-10T10:00:00Z",
            "X-Link-Version": "0.1.0",
          },
        })
      }
      return new Response(null, { status: 404 })
    })

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "ok",
      text: "{}",
      fileWrittenAt: "2026-12-10T10:00:00Z",
      linkVersion: "0.1.0",
    })
  })

  it("skips a port held by another program", async () => {
    const fetchImpl = fakeFetch((url) =>
      url.endsWith("/v1/status")
        ? Response.json({ hello: "world" })
        : new Response(null, { status: 404 })
    )

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "notRunning",
    })
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it("reports not running when no port answers", async () => {
    const fetchImpl = fakeFetch(() => {
      throw new TypeError("Failed to fetch")
    })

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "notRunning",
    })
  })

  it("reports a missing game file", async () => {
    const fetchImpl = fakeFetch(() => linkStatus(null))

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "noGameFile",
    })
  })

  it("reports a missing game file when the file read fails", async () => {
    const fetchImpl = fakeFetch((url) =>
      url.endsWith("/v1/status")
        ? linkStatus({ size: 2, sha256: "ab" })
        : new Response("file not found", { status: 404 })
    )

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "noGameFile",
    })
  })

  it.each([
    ["without", {}],
    ["with an unreadable", { "X-File-Modified-At": "yesterday-ish" }],
  ])(
    "fails a file %s write time, so the API's older-file guard can't be skipped",
    async (_, headers: Record<string, string>) => {
      const fetchImpl = fakeFetch((url) =>
        url.endsWith("/v1/status")
          ? linkStatus({ size: 2, sha256: "ab" })
          : new Response("{}", { headers })
      )

      await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
        status: "failed",
      })
    }
  )

  it("reports a failed read, not a missing Link, when the file fetch throws after the status", async () => {
    const fetchImpl = fakeFetch((url) => {
      if (url.endsWith("/v1/status")) return linkStatus({ size: 2 })
      throw new DOMException("The operation timed out.", "TimeoutError")
    })

    await expect(readGameFileFromLink(fetchImpl)).resolves.toEqual({
      status: "failed",
    })
  })

  it("gives every localhost request a timeout", async () => {
    const fetchImpl = fakeFetch((url) =>
      url.endsWith("/v1/status")
        ? linkStatus({ size: 2 })
        : new Response("{}", {
            headers: { "X-File-Modified-At": "2026-12-10T10:00:00Z" },
          })
    )

    await readGameFileFromLink(fetchImpl)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    for (const [, init] of fetchImpl.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
  })
})

describe("checkLink", () => {
  it("reports Link's version and the file's write time without reading the file", async () => {
    const fetchImpl = fakeFetch((url) =>
      url === "http://127.0.0.1:47823/v1/status"
        ? linkStatus({ modifiedAt: "2026-12-10T10:00:00Z", size: 2 })
        : new Response(null, { status: 404 })
    )

    await expect(checkLink(fetchImpl)).resolves.toEqual({
      status: "ready",
      linkVersion: "0.1.0",
      fileWrittenAt: "2026-12-10T10:00:00Z",
    })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("reports a missing game file", async () => {
    const fetchImpl = fakeFetch(() => linkStatus(null))

    await expect(checkLink(fetchImpl)).resolves.toEqual({
      status: "noGameFile",
      linkVersion: "0.1.0",
    })
  })

  it("reports not running when no port answers as Link", async () => {
    const fetchImpl = fakeFetch(() => Response.json({ hello: "world" }))

    await expect(checkLink(fetchImpl)).resolves.toEqual({
      status: "notRunning",
    })
  })
})
