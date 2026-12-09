import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"

/** The Legendary Event card's loading body: the event tile, then the synced summary below it. */
export function LegendaryEventWidgetSkeleton() {
  const { t } = useTranslation("common")
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="home-legendary-event-loading"
    >
      <span className="sr-only">{t("home.legendary.loading")}</span>
      <Skeleton className="h-18.5 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-md" />
    </div>
  )
}
