const DAY_MS = 24 * 60 * 60 * 1000

/** True when the game last wrote its file over a day ago: the player should start the game first. */
export function isGameFileStale(
  fileWrittenAt: string | null,
  nowMs: number
): boolean {
  if (!fileWrittenAt) return false
  const writtenMs = Date.parse(fileWrittenAt)
  return Number.isFinite(writtenMs) && nowMs - writtenMs > DAY_MS
}
