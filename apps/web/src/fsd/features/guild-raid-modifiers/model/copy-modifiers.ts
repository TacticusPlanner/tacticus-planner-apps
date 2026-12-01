import type {
  GuildRaidEncounterModifier,
  GuildRaidModifierChange,
} from "@/entities/guild-raid/setting"

const encounterKey = (encounter: {
  difficulty: string
  set: number
  encounterIndex: number
}) => `${encounter.difficulty}:${encounter.set}:${encounter.encounterIndex}`

/**
 * "Copy from season": the source season's texts for the encounters both seasons share. An empty source
 * text is not copied, so copying never clears a field. `replaced` counts the shown season's texts the
 * copy would overwrite with a different one.
 */
export function planCopy(
  target: readonly GuildRaidEncounterModifier[],
  source: readonly GuildRaidEncounterModifier[]
): { changes: GuildRaidModifierChange[]; replaced: number } {
  const shown = new Map(
    target.map((encounter) => [encounterKey(encounter), encounter])
  )
  const changes: GuildRaidModifierChange[] = []
  let replaced = 0
  for (const encounter of source) {
    const text = encounter.text?.trim()
    const current = shown.get(encounterKey(encounter))
    if (!text || !current) continue
    const currentText = current.text?.trim() ?? ""
    if (currentText === text) continue
    if (currentText !== "") replaced += 1
    changes.push({
      difficulty: encounter.difficulty,
      set: encounter.set,
      encounterIndex: encounter.encounterIndex,
      text,
    })
  }
  return { changes, replaced }
}

const RARITY_ORDER: readonly GuildRaidEncounterModifier["difficulty"][] = [
  "Mythic",
  "Legendary",
  "Epic",
  "Rare",
  "Uncommon",
  "Common",
]

/** Left prime, boss, right prime: how a set's encounters stand in the game. Index 0 is the boss. */
const SLOT_ORDER = [1, 0, 2]

const slotRank = (encounterIndex: number) => {
  const rank = SLOT_ORDER.indexOf(encounterIndex)
  return rank === -1 ? SLOT_ORDER.length + encounterIndex : rank
}

/**
 * The encounters grouped by rarity and set: the highest rarity first, a rarity's sets in fight order,
 * and each set as left prime, boss, right prime.
 */
export function groupEncounters(
  encounters: readonly GuildRaidEncounterModifier[]
): {
  key: string
  difficulty: GuildRaidEncounterModifier["difficulty"]
  set: number
  encounters: GuildRaidEncounterModifier[]
}[] {
  const groups = new Map<
    string,
    {
      key: string
      difficulty: GuildRaidEncounterModifier["difficulty"]
      set: number
      encounters: GuildRaidEncounterModifier[]
    }
  >()
  for (const encounter of encounters) {
    const key = `${encounter.difficulty}:${encounter.set}`
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        difficulty: encounter.difficulty,
        set: encounter.set,
        encounters: [],
      }
      groups.set(key, group)
    }
    group.encounters.push(encounter)
  }
  return [...groups.values()]
    .toSorted((a, b) => {
      const byRarity =
        RARITY_ORDER.indexOf(a.difficulty) - RARITY_ORDER.indexOf(b.difficulty)
      return byRarity === 0 ? a.set - b.set : byRarity
    })
    .map((group) => ({
      ...group,
      encounters: group.encounters.toSorted(
        (a, b) => slotRank(a.encounterIndex) - slotRank(b.encounterIndex)
      ),
    }))
}

export { encounterKey }
