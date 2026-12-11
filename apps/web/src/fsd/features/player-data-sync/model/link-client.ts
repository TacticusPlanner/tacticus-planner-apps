/** Link's fixed port, then its two fallbacks (spec: tacticus-planner-link). */
const LINK_PORTS = [47823, 47824, 47825] as const

export const LINK_DOWNLOAD_URL =
  "https://github.com/TacticusPlanner/tacticus-planner-link/releases/latest"

/** Snowprint's download page for the Tacticus PC launcher. */
export const TACTICUS_PC_DOWNLOAD_URL = "https://download-tacticus.stash.gg"

/** Where the game keeps the progress file, for players who upload it by hand. */
export const GAME_FOLDER_PATH =
  "%USERPROFILE%\\AppData\\LocalLow\\Snowprint\\Warhammer 40,000_ Tacticus"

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

/** What Link reports before any file is read; the dialog checks it on open. */
export type LinkCheck =
  | {
      status: "ready"
      linkVersion: string
      /** The game file's last write, when Link could read it. */
      fileWrittenAt: string | null
    }
  /** Link is running but found no game progress file on this PC. */
  | { status: "noGameFile"; linkVersion: string }
  | { status: "notRunning" }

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

const defaultFetch: typeof fetch = (input, init) =>
  globalThis.fetch(input, init)

/** The first port that answers as Link, with its status. */
async function findLink(
  fetchImpl: typeof fetch
): Promise<{ base: string; status: LinkStatus } | null> {
  for (const port of LINK_PORTS) {
    const base = `http://127.0.0.1:${port}`
    const status = await readStatus(fetchImpl, base)
    if (status) return { base, status }
  }
  return null
}

function fileModifiedAt(userProgression: unknown): string | null {
  if (typeof userProgression !== "object" || userProgression === null) {
    return null
  }
  const modifiedAt = (userProgression as { modifiedAt?: unknown }).modifiedAt
  return typeof modifiedAt === "string" ? modifiedAt : null
}

/**
 * Whether Link runs on this PC and has the game file; reads only Link's status, never the file. The
 * dialog calls it when it opens: the browser may ask the player to allow local network access then.
 */
export async function checkLink(
  fetchImpl: typeof fetch = defaultFetch
): Promise<LinkCheck> {
  const found = await findLink(fetchImpl)
  if (!found) return { status: "notRunning" }
  const { linkVersion, userProgression } = found.status
  if (userProgression === null || userProgression === undefined) {
    return { status: "noGameFile", linkVersion }
  }
  return {
    status: "ready",
    linkVersion,
    fileWrittenAt: fileModifiedAt(userProgression),
  }
}

/**
 * Reads the game's progress file through Link on 127.0.0.1, trying each port in turn. Only ever called
 * from a Sync click.
 */
export async function readGameFileFromLink(
  fetchImpl: typeof fetch = defaultFetch
): Promise<LinkFileRead> {
  const found = await findLink(fetchImpl)
  if (!found) return { status: "notRunning" }
  const { base, status } = found
  if (status.userProgression === null || status.userProgression === undefined) {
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
