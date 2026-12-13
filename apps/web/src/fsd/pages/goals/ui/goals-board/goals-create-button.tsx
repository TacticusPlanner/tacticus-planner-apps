import { useTranslation } from "react-i18next"
import { Plus } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { useCreateGoalLauncher } from "@/features/goal-planning"

/** The Goals toolbar's page action (filled); preselects the scoped project. On phones it is a
 *  filled "+" icon button named "Create goal", so the project select keeps row 1 beside it. */
export function GoalsCreateButton({ scopeId }: { scopeId: string | null }) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const launchCreateGoal = useCreateGoalLauncher()
  const launch = () =>
    scopeId ? launchCreateGoal({ projectIds: [scopeId] }) : launchCreateGoal()

  if (isMobile) {
    return (
      <IconButton
        className="shrink-0"
        data-testid="goals-create-goal"
        label={t("goals.createButton")}
        onClick={launch}
        size="icon-lg"
        variant="default"
      >
        <Plus />
      </IconButton>
    )
  }
  return (
    <Button data-testid="goals-create-goal" onClick={launch}>
      <Plus data-icon="inline-start" />
      {t("goals.createButton")}
    </Button>
  )
}
