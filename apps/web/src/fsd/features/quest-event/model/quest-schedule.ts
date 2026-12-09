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

function questHero(
  entry: QuestCalendarEntry,
  definitionsById: ReadonlyMap<string, QuestDefinition>
): string | null {
  if (definitionsById.get(entry.definitionId)?.type !== QUEST_DEFINITION_TYPE)
    return null
  const hero = entry.parameters?.featuredCharacterId
  return typeof hero === "string" ? hero : null
}

/**
 * The featured hero of the quest that ended last before now (audit N1: shown read-only when no quest
 * is running, claimable or announced), read from every calendar run, so a hero who also has a run
 * far ahead still counts; null when no quest has ended.
 */
export function lastQuestHero(
  entries: readonly QuestCalendarEntry[],
  definitionsById: ReadonlyMap<string, QuestDefinition>,
  nowMs: number
): string | null {
  let last: { heroId: string; endMs: number } | null = null
  for (const entry of entries) {
    const heroId = questHero(entry, definitionsById)
    const endMs = Date.parse(entry.endUtc)
    if (heroId === null || endMs > nowMs) continue
    if (!last || endMs > last.endMs) last = { heroId, endMs }
  }
  return last?.heroId ?? null
}

/**
 * One calendar run per featured hero (audit N1, N2): the running one, else the nearest upcoming
 * one, else the latest past one. The nearest upcoming run across all heroes is "next" when it starts
 * within `nextWithinMs` (the window the page looks ahead for the current quest), so the picker
 * never marks a run "next" while the page says none is announced. Sorted by start, earliest first.
 */
export function questSchedule(
  entries: readonly QuestCalendarEntry[],
  definitionsById: ReadonlyMap<string, QuestDefinition>,
  nowMs: number,
  nextWithinMs = Number.POSITIVE_INFINITY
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
    const hero = questHero(entry, definitionsById)
    if (hero === null) continue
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
  const next = runs.find(
    (run) => run.rank === 1 && Date.parse(run.startUtc) - nowMs <= nextWithinMs
  )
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

/** A hero's status in the schedule, "none" when the calendar has no run for them (analytics). */
export function questRunStatus(
  schedule: readonly QuestScheduleEntry[],
  heroId: string
): QuestScheduleStatus | "none" {
  return schedule.find((run) => run.heroId === heroId)?.status ?? "none"
}

/**
 * The picker's heroes in calendar order, each with its run (dates and Live / Next, audit N2); heroes
 * with no run come last, in catalog order.
 */
export function questPickerHeroes<T extends { id: string }>(
  heroes: readonly T[],
  schedule: readonly QuestScheduleEntry[]
): (T & { run: QuestScheduleEntry | undefined })[] {
  const order = new Map(schedule.map((run, index) => [run.heroId, index]))
  return heroes
    .map((hero) => ({
      ...hero,
      run: schedule.find((run) => run.heroId === hero.id),
    }))
    .toSorted(
      (a, b) =>
        (order.get(a.id) ?? Number.POSITIVE_INFINITY) -
        (order.get(b.id) ?? Number.POSITIVE_INFINITY)
    )
}
