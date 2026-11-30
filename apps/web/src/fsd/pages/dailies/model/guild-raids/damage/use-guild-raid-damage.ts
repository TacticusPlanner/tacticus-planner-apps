import { useMemo } from "react"
import type {
  DamageTypeStorageModel,
  RaidBossesStorageModel,
} from "@workspace/game-catalog"

import { combineReadStates } from "@/shared/lib"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import { useUnitPowerContext } from "@/shared/unit-power"

import { estimateRaidDamage } from "./hero-raid-damage"
import type { HeroRaidDamage, RaidDamageCatalog } from "./hero-raid-damage"
import { buildRaidTargets } from "./raid-targets"
import type { LiveRaidSeason, RaidTarget } from "./raid-targets"

export type GuildRaidDamageView =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  /** The catalog lacks the boss, or the power data isn't served: nothing to estimate with. */
  | { status: "unavailable" }
  /** Signed in, but the roster has never synced. */
  | { status: "notSynced" }
  | {
      status: "ready"
      targets: RaidTarget[]
      target: RaidTarget
      rows: HeroRaidDamage[]
    }

const toRaidUnits = (rows: RaidBossesStorageModel[]) => ({
  bosses: rows[0]?.bosses ?? [],
  primes: rows[0]?.primes ?? [],
})

const toDamageTypes = (rows: DamageTypeStorageModel[]) =>
  new Map(rows.map((row) => [row.id, row]))

/**
 * Expected damage per attack of each synced hero against the live boss or one of its primes
 * (`targetKey`; the boss when it doesn't match). Recomputed only when the target or a read changes.
 */
export function useGuildRaidDamage(
  liveSeason: LiveRaidSeason | null,
  targetKey: string
): GuildRaidDamageView {
  const read = combineReadStates(
    useCatalogDataset("raid-bosses", toRaidUnits),
    useCatalogDataset("characters", toById),
    useCatalogDataset("equipment", toById),
    useCatalogDataset("damage-types", toDamageTypes),
    usePlayerChunk("characters")
  )
  const powerRead = useUnitPowerContext()
  const ready = read.status === "ready" ? read.data : undefined
  const [raidUnits, characters, items, damageTypes, roster] = ready ?? []
  const power = powerRead.status === "ready" ? powerRead.data : undefined

  const targets = useMemo(
    () =>
      liveSeason && raidUnits
        ? buildRaidTargets({ season: liveSeason, ...raidUnits })
        : [],
    [liveSeason, raidUnits]
  )
  const target =
    targets.find((candidate) => candidate.key === targetKey) ?? targets[0]

  const rows = useMemo(() => {
    if (!target || !power || !characters || !items || !damageTypes || !roster)
      return undefined
    const catalog: RaidDamageCatalog = {
      power,
      characters,
      items,
      damageTypes,
    }
    return estimateRaidDamage(roster, catalog, target.defence)
  }, [target, power, characters, items, damageTypes, roster])

  if (read.status === "loading" || powerRead.status === "loading")
    return { status: "loading" }
  if (read.status === "error") return { status: "failed", retry: read.retry }
  if (powerRead.status === "error")
    return { status: "failed", retry: powerRead.retry }
  if (!target || !power) return { status: "unavailable" }
  if (!roster || !rows) return { status: "notSynced" }
  return { status: "ready", targets, target, rows }
}
