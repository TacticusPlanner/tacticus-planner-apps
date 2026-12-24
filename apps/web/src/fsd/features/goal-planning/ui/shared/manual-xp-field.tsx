import { useId } from "react"
import { useTranslation } from "react-i18next"
import { FieldLabel } from "@workspace/ui/components/field"
import { Switch } from "@workspace/ui/components/switch"

/** A Rank or character Ability goal's "Manually farm XP": the goal claims no XP books and gets no XP
 *  date. */
export function ManualXpField({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const hintId = useId()
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <FieldLabel htmlFor={id}>{t("goals.manualXp.label")}</FieldLabel>
        <p className="text-sm text-muted-foreground" id={hintId}>
          {t("goals.manualXp.hint")}
        </p>
      </div>
      <Switch
        aria-describedby={hintId}
        checked={checked}
        data-testid="goal-manual-xp"
        id={id}
        onCheckedChange={onChange}
      />
    </div>
  )
}
