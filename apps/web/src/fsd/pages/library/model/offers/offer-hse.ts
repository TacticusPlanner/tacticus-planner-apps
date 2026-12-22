/** A home screen event in the events calendar: its definition, and which variant or faction of it. */
export type HseOccurrence = {
  definitionId: string
  /** The occurrence's `hseVariant`; the game's first version of the event has none. */
  variant?: string
  /** A Faction Boost's faction. */
  factionId?: string
}

/** Offer ids name a home screen event by its internal name; these differ from the calendar's. */
const RENAMED: Readonly<Record<string, readonly HseOccurrence[]>> = {
  "11th_edition": [
    { definitionId: "hse-11th-edition-week-1" },
    { definitionId: "hse-11th-edition-week-2" },
    { definitionId: "hse-11th-edition-week-3" },
  ],
  defeat_waves: [{ definitionId: "hse-against-the-tide" }],
  defeat_waves_2: [{ definitionId: "hse-against-the-tide", variant: "run-2" }],
  // One pair of events: the player picks a side.
  emperor_dark_gods: [
    { definitionId: "hse-for-the-emperor" },
    { definitionId: "hse-for-the-dark-gods" },
  ],
  faction_focus_october_2026: [
    { definitionId: "hse-faction-focus", variant: "october-2026" },
  ],
  kill_tyranids: [{ definitionId: "hse-purge-order" }],
  rarity_training_rush: [{ definitionId: "hse-training-rush" }],
  trait_boost_rapidassault: [{ definitionId: "hse-trait-boost-rapid-assault" }],
  trait_boost_terminator_armour: [{ definitionId: "hse-terminator-boost" }],
}

const FACTION_BOOST = /^faction_boost_(.+)$/

const pascalCase = (snake: string) =>
  snake
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")

/** The calendar's events an offer id's home screen event (`warp_surge`) stands for, at least one. */
export function hseOccurrences(event: string): readonly HseOccurrence[] {
  const renamed = RENAMED[event]
  if (renamed) return renamed
  const faction = FACTION_BOOST.exec(event)?.[1]
  if (faction !== undefined)
    return [
      { definitionId: "hse-faction-boost", factionId: pascalCase(faction) },
    ]
  return [{ definitionId: `hse-${event.replaceAll("_", "-")}` }]
}
