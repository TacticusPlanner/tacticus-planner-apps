export type QuestScoreField = "medals" | "lightning" | "objective"

/**
 * Lets one `quest_score_entered` event through per quest, battle and field (audit X1): a Lightning
 * Victory stepper or typed number changes the score on every step or keystroke, which would inflate
 * the counts. Returns whether this change should send the event (never without a quest).
 */
export function createScoreEventGate(): (
  heroId: string | null,
  battle: number,
  field: QuestScoreField
) => heroId is string {
  const sent = new Set<string>()
  return (heroId, battle, field): heroId is string => {
    if (heroId === null) return false
    const key = `${heroId}:${battle}:${field}`
    if (sent.has(key)) return false
    sent.add(key)
    return true
  }
}
