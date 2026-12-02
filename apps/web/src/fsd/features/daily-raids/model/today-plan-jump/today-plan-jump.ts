import { isRecord } from "@/shared/lib"

/** In-page anchor of Today's plan area: the plan card, or Bonus raids when they take its place. */
export const TODAY_PLAN_ID = "today-plan"

/**
 * Navigation state a link to Today (`/dailies/raids`) passes to bring the plan into view on
 * arrival: on a phone the controls and glance tiles push it below the fold. Home's "Open today's
 * raids" sends it there.
 */
export const TODAY_PLAN_JUMP_STATE = { jumpToTodayPlan: true } as const

/** Whether a location's navigation state asks Today to bring its plan into view. */
export function wantsTodayPlanJump(state: unknown): boolean {
  return isRecord(state) && state.jumpToTodayPlan === true
}
