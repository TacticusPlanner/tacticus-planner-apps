import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"

/** The Legendary Event card's loading body: the header row, the shards bar, then the lanes. */
export function LegendaryEventWidgetSkeleton() {
  const { t } = useTranslation("common")
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="home-legendary-event-loading"
    >
      <span className="sr-only">{t("home.legendary.loading")}</span>
      <Skeleton className="h-12 w-full rounded-lg" />
      <Skeleton className="h-8 w-full rounded-md" />
      <Skeleton className="h-24 w-full rounded-md" />
    </div>
  )
}
