import type { BattleId } from "@workspace/game-domain"

import type { DailyRaidLocationViewModel } from "./daily-raids.domain"

/** Rows that share one campaign (with its difficulty), shown under a single campaign header. */
export type CampaignGroup<Item> = {
  /** Stable React key: the campaign plus the first row's own key. */
  key: string
  /** `undefined` for a row whose battle the catalog cannot place in a campaign (its own group). */
  campaignKey: string | undefined
  items: Item[]
}

/**
 * Groups an ordered list by campaign without reordering it: each run of consecutive rows in the same
 * campaign becomes one group. A row with no known campaign is a group of its own. Used by the lists
 * that are a ranking of battles (HSE, HRE) so a list's order is the order its groups and rows show
 * in.
 */
export function groupConsecutiveByCampaign<Item>(
  items: readonly Item[],
  campaignOf: (item: Item) => string | undefined,
  keyOf: (item: Item) => string
): CampaignGroup<Item>[] {
  const groups: CampaignGroup<Item>[] = []
  for (const item of items) {
    const campaignKey = campaignOf(item)
    const last = groups.at(-1)
    if (last && campaignKey !== undefined && last.campaignKey === campaignKey) {
      last.items.push(item)
      continue
    }
    groups.push({
      key: `${campaignKey ?? "none"}:${keyOf(item)}`,
      campaignKey,
      items: [item],
    })
  }
  return groups
}

/** One battle row of Today's schedule, with the upgrade it farms there. */
export type ScheduleCampaignRow<Entry extends { battleId: BattleId }> = {
  resourceId: string
  entry: Entry
  /** Every entry of the row's upgrade, for its need badge. */
  resourceEntries: Entry[]
}

/**
 * Today's schedule as campaign groups. `resources` is the schedule's upgrade order (longest to finish
 * first), each with its planned locations. Every location joins its campaign's one group, wherever
 * its upgrade sits in the list, so the player raids a campaign once and moves on: groups go in the
 * order their campaign first appears and rows in the upgrades' order. A battle the catalog cannot
 * place in a campaign is a group of its own.
 *
 * `isRowVisible` drops a row (an exhausted location). `resources` is already sorted by `bandOf` (the
 * rarity sort): a row only joins a higher band's group when that is the last one, so a lower-rarity
 * row is never pulled above a higher-rarity one.
 */
export function groupScheduleByCampaign<Entry extends { battleId: BattleId }>(
  resources: readonly { resourceId: string; entries: Entry[] }[],
  campaignOf: (battleId: BattleId) => string | undefined,
  isRowVisible: (entry: Entry) => boolean = () => true,
  bandOf: (resourceId: string) => number = () => 0
): CampaignGroup<ScheduleCampaignRow<Entry>>[] {
  const groups: CampaignGroup<ScheduleCampaignRow<Entry>>[] = []
  // The groups a row of the current band can still join, by campaign.
  let openGroups = new Map<string, CampaignGroup<ScheduleCampaignRow<Entry>>>()
  let currentBand: number | undefined
  for (const row of visibleRows(resources, isRowVisible)) {
    const band = bandOf(row.resourceId)
    if (band !== currentBand) {
      currentBand = band
      const last = groups.at(-1)
      openGroups = new Map(
        last?.campaignKey === undefined ? [] : [[last.campaignKey, last]]
      )
    }
    const { battleId } = row.entry
    const campaignKey = campaignOf(battleId)
    const open =
      campaignKey === undefined ? undefined : openGroups.get(campaignKey)
    if (open) {
      open.items.push(row)
      continue
    }
    const group = {
      key: `${campaignKey ?? "none"}:${battleId}:${row.resourceId}`,
      campaignKey,
      items: [row],
    }
    groups.push(group)
    if (campaignKey !== undefined) openGroups.set(campaignKey, group)
  }
  return groups
}

/**
 * The schedule's rows in order. Combine goals lists an upgrade's location once per goal that farms
 * it there: one row is enough.
 */
function visibleRows<Entry extends { battleId: BattleId }>(
  resources: readonly { resourceId: string; entries: Entry[] }[],
  isRowVisible: (entry: Entry) => boolean
): ScheduleCampaignRow<Entry>[] {
  const rows = new Map<string, ScheduleCampaignRow<Entry>>()
  for (const { resourceId, entries } of resources) {
    for (const entry of entries) {
      const key = `${entry.battleId}:${resourceId}`
      if (rows.has(key) || !isRowVisible(entry)) continue
      rows.set(key, { resourceId, entry, resourceEntries: entries })
    }
  }
  return [...rows.values()]
}

/**
 * A one-row-per-battle list that follows the schedule's upgrade order (the Home widget) grouped the
 * way Today groups it (`groupScheduleByCampaign`), so a list reads the same on Home as on Today.
 */
export function groupRowsByUpgradeCampaign<
  Row extends { battleId: BattleId; resourceId: string },
>(
  rows: readonly Row[],
  campaignOf: (battleId: BattleId) => string | undefined
): CampaignGroup<Row>[] {
  return groupScheduleByCampaign(
    rows.map((row) => ({ resourceId: row.resourceId, entries: [row] })),
    campaignOf
  ).map((group) => ({
    ...group,
    items: group.items.map(({ entry }) => entry),
  }))
}

/**
 * A location's node with no difficulty word ("36", "12B"), for a row under its campaign's header.
 * `undefined` when the catalog has no node label for it.
 */
export function locationNodeNumber(
  location: Pick<DailyRaidLocationViewModel, "nodeLabel" | "difficultyLabel">
): string | undefined {
  const { nodeLabel, difficultyLabel } = location
  const node =
    difficultyLabel && nodeLabel.startsWith(difficultyLabel)
      ? nodeLabel.slice(difficultyLabel.length).trim()
      : nodeLabel.trim()
  return node === "" ? undefined : node
}
