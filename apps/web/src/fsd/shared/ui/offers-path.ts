/** The Library's offers for a unit's shards or a kind of event (the page's own filters). */
export const offersPath = (filter: { unit: string } | { event: string }) =>
  `/library/offers?${new URLSearchParams(filter)}`
