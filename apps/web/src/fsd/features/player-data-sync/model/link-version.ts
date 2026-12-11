/** GitHub's newest published Link release; public, CORS-enabled, no token needed. */
const LATEST_RELEASE_URL =
  "https://api.github.com/repos/TacticusPlanner/tacticus-planner-link/releases/latest"

const RELEASE_TIMEOUT_MS = 10_000

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/

function parseVersion(value: string): [number, number, number] | null {
  const match = VERSION.exec(value.trim())
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

/**
 * True when `latest` is a newer x.y.z than the running Link. Dev builds report 0.0.0 and anything
 * that isn't x.y.z can't be compared: neither is ever "outdated".
 */
export function isNewerLinkVersion(latest: string, running: string): boolean {
  const next = parseVersion(latest)
  const current = parseVersion(running)
  if (!next || !current || current.every((part) => part === 0)) return false
  const [nextMajor, nextMinor, nextPatch] = next
  const [major, minor, patch] = current
  if (nextMajor !== major) return nextMajor > major
  if (nextMinor !== minor) return nextMinor > minor
  return nextPatch > patch
}

/** The newest released Link version ("0.2.0"), or null when GitHub can't be reached. */
export async function fetchLatestLinkVersion(
  fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init)
): Promise<string | null> {
  try {
    const response = await fetchImpl(LATEST_RELEASE_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(RELEASE_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const body: unknown = await response.json()
    const tag = (body as { tag_name?: unknown } | null)?.tag_name
    if (typeof tag !== "string") return null
    const version = parseVersion(tag)
    return version ? version.join(".") : null
  } catch {
    return null
  }
}
