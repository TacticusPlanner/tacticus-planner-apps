import { sumRanges } from "@/shared/lib"

/** A Survival event's most points per source, as the catalog serves them. */
export interface SurvivalPointSources {
  freeMissions: number
  premiumMissions: number
  survivalFree: number
  survivalPremium: number
  max: number
}

/** What a free player can earn, what the Season Pass adds, and the event's most points. */
export interface PointsSummary {
  free: { total: number; missions: number; battles: number }
  pass: { total: number; missions: number; battles: number }
  max: number
}

/** Splits an event's point sources into free and Season Pass groups. */
export function pointsSummary(points: SurvivalPointSources): PointsSummary {
  return {
    free: {
      total: points.freeMissions + points.survivalFree,
      missions: points.freeMissions,
      battles: points.survivalFree,
    },
    pass: {
      total: points.premiumMissions + points.survivalPremium,
      missions: points.premiumMissions,
      battles: points.survivalPremium,
    },
    max: points.max,
  }
}

/**
 * How many milestones free points reach: those whose required points are at most `freePoints`.
 * The rest need the Season Pass's points.
 */
export function freeMilestoneReach(
  milestones: readonly { requiredProgress: number }[],
  freePoints: number
): { reached: number; total: number } {
  return {
    reached: milestones.filter(
      (milestone) => milestone.requiredProgress <= freePoints
    ).length,
    total: milestones.length,
  }
}

/** The offer each paid point source comes from: the Season Pass unlocks the premium missions, the Play
 *  more bundle adds Survival battles. */
const OFFER_BY_SOURCE = { missions: "pass", battles: "playmore" } as const

/** The offer that pays a paid point source, when the event sells it. */
export function offerForPointSource<Offer extends { kind: string }>(
  offers: readonly Offer[],
  source: keyof typeof OFFER_BY_SOURCE
): Offer | undefined {
  return offers.find((offer) => offer.kind === OFFER_BY_SOURCE[source])
}

interface RewardRange {
  type: string
  min: number
  max: number
}

const EVENT_POINTS = new Set(["xp_seasonal", "xp_seasonalCrescendo"])

const eventPoints = (rewards: readonly RewardRange[]) =>
  rewards
    .filter((reward) => EVENT_POINTS.has(reward.type))
    .reduce((sum, reward) => sum + reward.max, 0)

/** What one Survival battle pays in event points: each medal that pays them, and the featured hero
 *  reaching each rarity. Both the free and the extra battle points are battles like this. */
export interface BattlePoints {
  perBattle: number
  medals: { medal: string; wave: number; points: number }[]
  rarities: { rarity: string; points: number }[]
}

export function battlePoints(scoring: {
  medals: readonly {
    medal: string
    wave: number
    rewards: readonly RewardRange[]
  }[]
  rarityMilestones: readonly {
    rarity: string
    rewards: readonly RewardRange[]
  }[]
}): BattlePoints {
  const medals = scoring.medals
    .map((medal) => ({
      medal: medal.medal,
      wave: medal.wave,
      points: eventPoints(medal.rewards),
    }))
    .filter((medal) => medal.points > 0)
  const rarities = scoring.rarityMilestones
    .map((milestone) => ({
      rarity: milestone.rarity,
      points: eventPoints(milestone.rewards),
    }))
    .filter((milestone) => milestone.points > 0)
  return {
    perBattle: [...medals, ...rarities].reduce(
      (sum, source) => sum + source.points,
      0
    ),
    medals,
    rarities,
  }
}

/** What opening every progress chest costs (they all cost the event currency) and pays in total;
 *  `null` without chests. */
export function chestTotal(
  chests: readonly {
    cost: { type: string; amount: number }
    rewards: readonly RewardRange[]
  }[]
): { cost: { type: string; amount: number }; rewards: RewardRange[] } | null {
  const first = chests[0]
  if (!first) return null
  return {
    cost: {
      type: first.cost.type,
      amount: chests.reduce((sum, chest) => sum + chest.cost.amount, 0),
    },
    rewards: sumRanges(
      chests.flatMap((chest) => chest.rewards),
      (reward) => reward.type
    ),
  }
}
