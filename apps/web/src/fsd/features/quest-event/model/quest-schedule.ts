import type { QuestCalendarEntry, QuestDefinition } from "./quest-instance"

/** Where a quest's shown run sits against now: running, the next quest to start, a later one, or
 *  the last one that ran. */
type QuestScheduleStatus = "live" | "next" | "later" | "past"

export type QuestScheduleEntry = {
  heroId: string
  startUtc: string
  endUtc: string
  status: QuestScheduleStatus
}

const QUEST_DEFINITION_TYPE = "Quest"

/**
 * One calendar run per featured hero (audit N1, N2): the running one, else the nearest upcoming
 * one, else the latest past one. Exactly one upcoming run across all heroes is "next". Sorted by
 * start, earliest first.
 */
export function questSchedule(
  entries: readonly QuestCalendarEntry[],
  definitionsById: ReadonlyMap<string, QuestDefinition>,
  nowMs: number
): QuestScheduleEntry[] {
  const byHero = new Map<string, QuestCalendarEntry>()
  const rank = (entry: QuestCalendarEntry) => {
    const start = Date.parse(entry.startUtc)
    const end = Date.parse(entry.endUtc)
    if (start <= nowMs && nowMs < end) return 0
    return start > nowMs ? 1 : 2
  }
  // Within a rank: the nearest upcoming start, or the latest past start.
  const better = (a: QuestCalendarEntry, b: QuestCalendarEntry) => {
    const byRank = rank(a) - rank(b)
    if (byRank !== 0) return byRank < 0
    const delta = Date.parse(a.startUtc) - Date.parse(b.startUtc)
    return rank(a) === 1 ? delta < 0 : delta > 0
  }
  for (const entry of entries) {
    if (definitionsById.get(entry.definitionId)?.type !== QUEST_DEFINITION_TYPE)
      continue
    const hero = entry.parameters?.featuredCharacterId
    if (typeof hero !== "string") continue
    const held = byHero.get(hero)
    if (!held || better(entry, held)) byHero.set(hero, entry)
  }
  const runs = [...byHero]
    .map(([heroId, entry]) => ({
      heroId,
      startUtc: entry.startUtc,
      endUtc: entry.endUtc,
      rank: rank(entry),
    }))
    .toSorted((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
  const next = runs.find((run) => run.rank === 1)
  return runs.map(({ rank: runRank, ...run }) => ({
    ...run,
    status:
      runRank === 0
        ? "live"
        : runRank === 2
          ? "past"
          : run.heroId === next?.heroId
            ? "next"
            : "later",
  }))
}
