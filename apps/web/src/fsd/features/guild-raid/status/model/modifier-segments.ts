import type { GuildRaidModifierView } from "./guild-raid-status-view-model"

/**
 * Each modifier's part of the bar in percent: from the HP where it activates up to where the one before it
 * did. Null when there are none or a threshold is unknown.
 */
export function modifierSegments(
  modifiers: readonly Pick<GuildRaidModifierView, "activation">[],
  maximum: number
) {
  if (modifiers.length === 0 || maximum <= 0) return null
  const segments: { start: number; end: number }[] = []
  let end = 100
  for (const { activation } of modifiers) {
    if (activation.kind === "unknown") return null
    const start = Math.min(end, (activation.remainingHp / maximum) * 100)
    segments.push({ start, end })
    end = start
  }
  return segments
}
