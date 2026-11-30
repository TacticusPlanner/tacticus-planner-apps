// Expected damage of one normal attack against a target, from the per-hit rule read off Guild Raid
// replay RNG logs (170 replays, game 1.36–1.44):
//
//   hit = max(r·(D + C) − A, p·r·(D + C)) − B,  r uniform in [0.8, 1.2]
//
// D is the attacker's Damage, C its crit damage (only on a crit), A the target's armour, p the
// weapon's pierce ratio and B the target's block damage (only on a blocked hit, floored at 0). Crit
// damage joins the roll before armour; block comes off last. Crits and blocks chain: a hit can only
// crit (or be blocked) when the hit before it did, so hit k crits with chance c^k. Abilities, buffs
// and flat ability damage are not modelled.

/** One weapon's normal attack. Chances are in percent; `pierceRatio` is 0–1. */
export type AttackProfile = {
  damage: number
  critChance: number
  critDamage: number
  hits: number
  pierceRatio: number
  /** False for damage the target cannot block (Psychic: the `NoBlocking` damage-type trait). */
  blockable: boolean
}

/** The target's defence. `blockChance` is in percent. */
export type DefenceProfile = {
  armour: number
  blockChance: number
  blockDamage: number
}

/**
 * Where the attacker's hits land against the armour breakpoint `A / (1 − p)`, below which a hit only
 * deals its pierce share: `clear` when every roll is above it, `near` when low rolls fall below it,
 * `below` when every roll does (only pierce, and crits that lift a hit over it, get through).
 */
export type ArmourMargin = "clear" | "near" | "below"

export type AttackDamage = {
  /** Expected damage of the whole attack, crits and the target's blocks included. */
  expected: number
  /** The same attack if the target never blocked. */
  withoutBlock: number
  /** Expected crits in the attack (c + c² + … + c^hits). */
  expectedCrits: number
  /** Expected blocked hits in the attack; 0 when the target can't block this damage. */
  expectedBlocks: number
  armour: ArmourMargin
}

const ROLL_LOW = 0.8
const ROLL_HIGH = 1.2

export function expectedAttackDamage(
  attack: AttackProfile,
  target: DefenceProfile
): AttackDamage {
  const hits = Math.max(0, Math.trunc(attack.hits))
  const pierce = clamp(attack.pierceRatio, 0, 1)
  const armour = Math.max(0, target.armour)
  const crit = clamp(attack.critChance, 0, 100) / 100
  const block = attack.blockable ? clamp(target.blockChance, 0, 100) / 100 : 0
  const blockDamage = Math.max(0, target.blockDamage)
  const critBase = attack.damage + Math.max(0, attack.critDamage)

  const normal = meanOverRoll(attack.damage, armour, pierce, 0)
  const critical = meanOverRoll(critBase, armour, pierce, 0)
  const normalBlocked = meanOverRoll(attack.damage, armour, pierce, blockDamage)
  const criticalBlocked = meanOverRoll(critBase, armour, pierce, blockDamage)

  const crits = chainSum(crit, hits)
  const blocks = chainSum(block, hits)
  // Crit and block chains roll independently, so hit k is both with chance (c·b)^k.
  const both = chainSum(crit * block, hits)

  const withoutBlock = hits * normal + crits * (critical - normal)
  const expected =
    withoutBlock +
    blocks * (normalBlocked - normal) +
    both * (normal - critical - normalBlocked + criticalBlocked)

  return {
    expected,
    withoutBlock,
    expectedCrits: crits,
    expectedBlocks: blocks,
    armour: armourMargin(attack.damage, armour, pierce),
  }
}

/** Where a Damage stat's ±20% rolls land against the armour breakpoint (see `ArmourMargin`). */
export function armourMargin(
  damage: number,
  armour: number,
  pierceRatio: number
): ArmourMargin {
  if (pierceRatio >= 1 || armour <= 0) return "clear"
  const breakpoint = armour / (1 - pierceRatio)
  if (damage * ROLL_HIGH <= breakpoint) return "below"
  if (damage * ROLL_LOW < breakpoint) return "near"
  return "clear"
}

/**
 * The mean of `max(max(x − A, p·x) − B, 0)` for x uniform over the ±20% roll of `base`. The
 * function is piecewise linear with kinks only at A/(1 − p), A + B and B/p, so the trapezoid rule
 * between those points is exact.
 */
function meanOverRoll(
  base: number,
  armour: number,
  pierce: number,
  block: number
): number {
  if (base <= 0) return 0
  const low = base * ROLL_LOW
  const high = base * ROLL_HIGH
  const hit = (x: number) =>
    Math.max(Math.max(x - armour, pierce * x) - block, 0)
  const kinks = [
    pierce < 1 ? armour / (1 - pierce) : Number.NaN,
    armour + block,
    pierce > 0 ? block / pierce : Number.NaN,
  ]
    .filter((x) => x > low && x < high)
    .toSorted((a, b) => a - b)
  const points = [low, ...kinks, high]
  let area = 0
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1] ?? low
    const to = points[index] ?? high
    area += ((hit(from) + hit(to)) / 2) * (to - from)
  }
  return area / (high - low)
}

/** c + c² + … + c^terms. */
function chainSum(ratio: number, terms: number): number {
  let sum = 0
  let term = ratio
  for (let index = 0; index < terms; index += 1) {
    sum += term
    term *= ratio
  }
  return sum
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}
