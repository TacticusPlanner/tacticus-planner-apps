import type { GameCatalogEventShopTask } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import { useTaskText } from "../model/use-task-text"

import { EntityIcon } from "@/shared/ui"

/** A mission's tasks, one a line, in the game's words with the target and keywords stressed. */
export function MissionTasks({
  tasks,
  className,
}: {
  tasks: readonly GameCatalogEventShopTask[]
  className?: string
}) {
  const text = useTaskText()
  return (
    <span className={cn("flex min-w-0 flex-col text-sm", className)}>
      {tasks.map((task, taskIndex) => (
        // A mission can repeat a task with another target, so the position keys it.
        <span key={taskIndex}>
          {text.parts(task).map((part, index) =>
            part.kind === "text" ? (
              <span key={index}>{part.text}</span>
            ) : (
              <strong className="font-semibold" key={index}>
                {part.iconUrl ? (
                  <EntityIcon
                    alt=""
                    className="mr-0.5 inline-block align-text-bottom"
                    size="icon"
                    src={part.iconUrl}
                  />
                ) : null}
                {part.text}
              </strong>
            )
          )}
        </span>
      ))}
    </span>
  )
}
