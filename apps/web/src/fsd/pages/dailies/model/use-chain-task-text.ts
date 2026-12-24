import type { HreChain } from "@/entities/hre-mission"
import { useTaskText } from "@/widgets/event-rewards"

type ChainTask = HreChain["missions"][number]["tasks"][number]

/** A chain mission's task in the game's words, with the featured hero's name in it. */
export function useChainTaskText(heroName: string) {
  const text = useTaskText()
  return (task: ChainTask) =>
    text
      .task({
        taskId: task.name,
        target: task.target,
        parameters: task.parameters,
      })
      .replaceAll("{[HERO_NAME]}", heroName)
}
