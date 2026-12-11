/** Link's fixed port, then its two fallbacks (spec: tacticus-planner-link). */
const LINK_PORTS = [47823, 47824, 47825] as const

/**
 * How long one port may take to answer the status check. Long enough for the browser's local network
 * access prompt on a first visit, short enough that a program that holds the port and never answers
 * doesn't stall the dialog.
 */
const STATUS_TIMEOUT_MS = 10_000

/** How long reading the game file may take; the file is a few MB on loopback. */
const FILE_TIMEOUT_MS = 30_000

export const LINK_DOWNLOAD_URL =
  "https://github.com/TacticusPlanner/tacticus-planner-link/releases/latest"

/** Snowprint's download page for the Tacticus PC launcher. */
export const TACTICUS_PC_DOWNLOAD_URL = "https://download-tacticus.stash.gg"

/**
 * Where the game keeps the progress file, for players who upload it by hand. The Mac folder is the
 * one the Mac app keeps its other local files in; nobody has checked it for this file on a Mac yet.
 */
export const GAME_FOLDER_PATHS = {
  windows:
    "%USERPROFILE%\\AppData\\LocalLow\\Snowprint\\Warhammer 40,000_ Tacticus",
  mac: "~/Library/Application Support/com.snowprintstudios.tacticus",
} as const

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
  /** Link answered its status but the file read failed, timed out or came without its write time. */
  | { status: "failed" }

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
      signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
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
  const modifiedAt = (
    userProgression as { modifiedAt?: unknown } | null | undefined
  )?.modifiedAt
  return typeof modifiedAt === "string" ? modifiedAt : null
}

/** The file's write time from Link's header; null when it is missing or not a date. */
function writtenAtHeader(response: Response): string | null {
  const value = response.headers.get("X-File-Modified-At")
  if (!value || Number.isNaN(Date.parse(value))) return null
  return value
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
      signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
    })
    if (file.status === 404) return { status: "noGameFile" }
    // The API refuses a file older than the last sync by this time, so a file without it never syncs.
    const fileWrittenAt = file.ok ? writtenAtHeader(file) : null
    if (!fileWrittenAt) return { status: "failed" }
    return {
      status: "ok",
      text: await file.text(),
      fileWrittenAt,
      linkVersion: file.headers.get("X-Link-Version") ?? status.linkVersion,
    }
  } catch {
    // Link just answered its status, so this is a failed read, not a missing Link.
    return { status: "failed" }
  }
}
