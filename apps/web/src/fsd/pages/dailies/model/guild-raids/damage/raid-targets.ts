import type { DefenceProfile } from "@workspace/game-domain"

import {
  applyStatAdjustment,
  computeStatAdjustments,
} from "@/entities/raid-boss"
import type {
  RaidBoss,
  RaidBossEncounterModifier,
  RaidBossStatStep,
} from "@/entities/raid-boss"
import type { GuildRaidModifierStatus } from "@/entities/guild-raid-status"

/** The live season fields the targets are read from (the API's Guild Raid status). */
export type LiveRaidSeason = {
  boss: { unitSetId: string; progressionIndex: number }
  primes: readonly {
    encounterIndex: number
    unitSetId: string
    progressionIndex: number
    modifiers: readonly GuildRaidModifierStatus[]
  }[]
}

/** A unit the guild fights this set: the boss or one of its primes, with the defence it has now. */
export type RaidTarget = {
  /** Stable key: "boss", or "prime-<encounterIndex>" (both primes can share a unit set id). */
  key: string
  kind: "boss" | "prime"
  unitSetId: string
  defence: DefenceProfile
  /** Armour before the primes' active modifiers, when they lowered it. */
  baseArmour?: number
}

/** The unit's stat step at a live 1-based `progressionIndex`, clamped into its ladder. */
function stepAt(
  unit: Pick<RaidBoss, "statProgression">,
  progressionIndex: number
): RaidBossStatStep | undefined {
  const steps = unit.statProgression
  if (steps.length === 0) return undefined
  const index = Math.min(Math.max(progressionIndex, 1), steps.length)
  return steps[index - 1]
}

function defenceOf(step: RaidBossStatStep): DefenceProfile {
  return {
    armour: step.fixedArmor,
    blockChance: step.blockChance ?? 0,
    blockDamage: step.blockDamage ?? 0,
  }
}

/** The status payload's modifier as the encounter-modifier shape the stat math reads. */
function asEncounterModifier(
  modifier: GuildRaidModifierStatus
): RaidBossEncounterModifier {
  return {
    hpLost: 0,
    modifierId: modifier.modifierId,
    type: modifier.type,
    target: modifier.target,
    subtarget: modifier.subtarget ?? undefined,
    amount: modifier.amount,
  }
}

/**
 * The boss and its primes as damage targets at the guild's live step. The boss's armour and block
 * take the primes' active `bossStat…Decrease` modifiers (damaging a prime lowers them); a prime's
 * own stats are its catalog step. A unit the catalog doesn't know is left out.
 */
export function buildRaidTargets(params: {
  season: LiveRaidSeason
  bosses: readonly RaidBoss[]
  primes: readonly RaidBoss[]
}): RaidTarget[] {
  const { season, bosses, primes } = params
  const targets: RaidTarget[] = []

  const boss = bosses.find((unit) => unit.unitSetId === season.boss.unitSetId)
  const bossStep = boss && stepAt(boss, season.boss.progressionIndex)
  if (bossStep) {
    const active = season.primes.flatMap((prime) =>
      prime.modifiers
        .filter((modifier) => modifier.active === true)
        .map(asEncounterModifier)
    )
    const adjustments = computeStatAdjustments(active)
    const base = defenceOf(bossStep)
    const defence: DefenceProfile = {
      armour: applyStatAdjustment(base.armour, "fixedArmor", adjustments),
      blockChance: applyStatAdjustment(
        base.blockChance,
        "blockChance",
        adjustments
      ),
      blockDamage: applyStatAdjustment(
        base.blockDamage,
        "blockDamage",
        adjustments
      ),
    }
    targets.push({
      key: "boss",
      kind: "boss",
      unitSetId: boss.unitSetId,
      defence,
      ...(defence.armour < base.armour ? { baseArmour: base.armour } : {}),
    })
  }

  for (const live of season.primes) {
    const prime = primes.find((unit) => unit.unitSetId === live.unitSetId)
    const step = prime && stepAt(prime, live.progressionIndex)
    if (!step) continue
    targets.push({
      key: `prime-${live.encounterIndex}`,
      kind: "prime",
      unitSetId: live.unitSetId,
      defence: defenceOf(step),
    })
  }

  return targets
}
