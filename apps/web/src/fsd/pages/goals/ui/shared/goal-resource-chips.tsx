import { ResourceChipList } from "@/shared/ui"
import { useGoalResourceChips } from "../../model/shared/use-goal-resource-chips"
import type {
  GoalResourceChip,
  GoalResourceChipsInput,
} from "../../model/shared/use-goal-resource-chips"

/** Icon chips for what a goal still needs (`goal-remaining-resources`). A goal card that splits them
 *  across rows calls `useGoalResourceChips` itself and renders each row with `GoalResourceChipList`. */
export function GoalResourceChips({
  className,
  ...input
}: GoalResourceChipsInput & { className?: string }) {
  const chips = useGoalResourceChips(input)
  return <GoalResourceChipList chips={chips} className={className} />
}

/** The chips of one goal, or any subset of them, in the order given (the shared `ResourceChipList`). */
export function GoalResourceChipList({
  chips,
  className,
}: {
  chips: readonly GoalResourceChip[]
  className?: string
}) {
  return (
    <ResourceChipList
      chips={chips}
      className={className}
      testIdPrefix="goal-resource"
    />
  )
}
