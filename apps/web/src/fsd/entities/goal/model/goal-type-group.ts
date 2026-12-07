import type { GoalKind } from "./types"

type TypeGroupable = { goalType: GoalKind; entityType: string }

/** The Group by type section a goal falls in. A Machine of War has no rank ladder: its levelling
 * goal is an Ability goal, which V1 listed with rank goals, so it joins Rank rather than sitting
 * next to character abilities. Every other goal groups under its own type. */
export function goalTypeGroupKey(goal: TypeGroupable): GoalKind {
  return goal.goalType === "Ability" && goal.entityType === "Mow"
    ? "Rank"
    : goal.goalType
}

/** True when a Rank section holds a Machine of War goal, so its heading names them too
 * ("Rank and Machines of War"). */
export function typeGroupHasMows(
  key: string,
  goals: readonly TypeGroupable[]
): boolean {
  return key === "Rank" && goals.some((goal) => goal.entityType === "Mow")
}
