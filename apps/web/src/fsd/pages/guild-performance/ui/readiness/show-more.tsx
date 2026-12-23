import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

/** "Show N more players" under a list cut short; nothing when none is left out. */
export function ShowMore({
  hidden,
  onShow,
}: {
  hidden: number
  onShow: () => void
}) {
  const { t } = useTranslation("guildPerformance")
  return hidden > 0 ? (
    <Button className="self-start" onClick={onShow} variant="link">
      {t("readiness.showMore", { count: hidden })}
    </Button>
  ) : null
}
