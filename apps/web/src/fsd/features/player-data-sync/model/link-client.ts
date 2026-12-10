/** Link's fixed port, then its two fallbacks (spec: tacticus-planner-link). */
const LINK_PORTS = [47823, 47824, 47825] as const

export const LINK_DOWNLOAD_URL =
  "https://github.com/TacticusPlanner/tacticus-planner-link/releases/latest"

export type LinkFileRead =
  | {
      status: "ok"
      text: string
      /** The file's last write, as Link reports it. */
      fileWrittenAt: string
      linkVersion: string | null
    }
  /** No port answered as Link: not installed, not running, or local access was blocked. */
  | { status: "notRunning" }
  /** Link answered but found no game progress file on this PC. */
  | { status: "noGameFile" }

type LinkStatus = { linkVersion: string; userProgression: unknown }

function isLinkStatus(value: unknown): value is LinkStatus {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { linkVersion?: unknown }).linkVersion === "string"
  )
}

async function readStatus(
  fetchImpl: typeof fetch,
  base: string
): Promise<LinkStatus | null> {
  try {
    const response = await fetchImpl(`${base}/v1/status`, {
      cache: "no-store",
    })
    if (!response.ok) return null
    const body: unknown = await response.json()
    // Another program can hold the port; only Link's own status body counts.
    return isLinkStatus(body) ? body : null
  } catch {
    return null
  }
}

/**
 * Reads the game's progress file through Link on 127.0.0.1, trying each port in turn. Only ever called
 * from a Sync click: the browser may ask the player to allow local network access.
 */
export async function readGameFileFromLink(
  fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init)
): Promise<LinkFileRead> {
  for (const port of LINK_PORTS) {
    const base = `http://127.0.0.1:${port}`
    const status = await readStatus(fetchImpl, base)
    if (!status) continue
    if (
      status.userProgression === null ||
      status.userProgression === undefined
    ) {
      return { status: "noGameFile" }
    }
    try {
      const file = await fetchImpl(`${base}/v1/files/user-progression`, {
        cache: "no-store",
      })
      if (!file.ok) return { status: "noGameFile" }
      return {
        status: "ok",
        text: await file.text(),
        fileWrittenAt:
          file.headers.get("X-File-Modified-At") ?? new Date().toISOString(),
        linkVersion: file.headers.get("X-Link-Version") ?? status.linkVersion,
      }
    } catch {
      return { status: "notRunning" }
    }
  }
  return { status: "notRunning" }
}
