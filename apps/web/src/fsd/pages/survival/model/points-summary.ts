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
