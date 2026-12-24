import type { GoalStatus } from "@/entities/goal"
import { ResourceChipList } from "@/shared/ui"
import {
  showsUnreservedStock,
  useGoalResourceChips,
} from "../../model/shared/use-goal-resource-chips"
import { UnreservedStockNote } from "./unreserved-stock-note"
import type {
  GoalResourceChip,
  GoalResourceChipsInput,
} from "../../model/shared/use-goal-resource-chips"

/** Icon chips for what a goal still needs (`goal-remaining-resources`). A goal card that splits them
 *  across rows calls `useGoalResourceChips` itself and renders each row with `GoalResourceChipList`. */
export function GoalResourceChips({
  className,
  status,
  ...input
}: GoalResourceChipsInput & { className?: string; status?: GoalStatus }) {
  const chips = useGoalResourceChips(input)
  return (
    <>
      <GoalResourceChipList chips={chips} className={className} />
      {showsUnreservedStock(status, chips) ? <UnreservedStockNote /> : null}
    </>
  )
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
