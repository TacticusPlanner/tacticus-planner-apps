/**
 * The newest changelog post, read from the public feed the UserJot widget loads its Updates tab
 * from (`GET /widget/v2/:projectId/updates`, CORS `*`, no auth for public posts). The v3 SDK has no
 * call that names the newest post, so this is the only way to know it. The feed is not a
 * documented API: any failure reads as "no post".
 */
const USERJOT_UPDATES_FEED = "https://widget.userjot.com/widget/v2"
const FEED_TIMEOUT_MS = 3000
const MAX_ID_LENGTH = 64
const MAX_TEXT_LENGTH = 300

/** The newest public changelog post. `excerpt` is the post's opening text, cut by UserJot. */
export type LatestUpdate = {
  id: string
  title: string
  excerpt: string
  publishedAtMs: number
}

type UpdatesFeedItemDto = {
  id?: unknown
  title?: unknown
  excerpt?: unknown
  publishedAt?: unknown
}

type UpdatesFeedPageDto = { items?: UpdatesFeedItemDto[] }

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT_LENGTH) : ""
}

/** The feed item as a post, or null when it has no usable id. */
export function mapUpdatesFeedItemToLatestUpdate(
  item: UpdatesFeedItemDto | undefined
): LatestUpdate | null {
  const id = item?.id
  if (typeof id !== "string" || id.length === 0 || id.length > MAX_ID_LENGTH) {
    return null
  }
  const publishedAtMs =
    typeof item?.publishedAt === "string" ? Date.parse(item.publishedAt) : NaN
  return {
    id,
    title: readText(item?.title),
    excerpt: readText(item?.excerpt),
    publishedAtMs,
  }
}

export async function fetchLatestUpdate(
  projectId: string,
  fetchImpl: typeof fetch = fetch
): Promise<LatestUpdate | null> {
  const url = `${USERJOT_UPDATES_FEED}/${encodeURIComponent(projectId)}/updates?limit=1`
  const response = await fetchImpl(url, {
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  })
  if (!response.ok) return null
  const page = (await response.json()) as UpdatesFeedPageDto
  return mapUpdatesFeedItemToLatestUpdate(page.items?.[0])
}
