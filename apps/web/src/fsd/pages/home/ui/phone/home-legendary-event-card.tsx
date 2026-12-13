import { lazy, Suspense } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { HomeSectionHeading } from "./home-carousel"

// The lane and run maths are only for this card, so its body arrives in its own chunk (as the
// desktop card's does).
const HomeLegendaryEventCompactBody = lazy(() =>
  import("./home-legendary-event-compact-body").then((m) => ({
    default: m.HomeLegendaryEventCompactBody,
  }))
)

/** The phone Home's compact Legendary Event card: the live (or next) event, its lanes side by side
 *  and the event after it. The heading links to All events. */
export function HomeLegendaryEventCard() {
  const { t } = useTranslation("common")
  return (
    <section
      aria-labelledby="home-legendary-event-heading"
      className="flex flex-col gap-2"
      data-testid="home-legendary-event"
      id="home-legendary-event"
    >
      <HomeSectionHeading
        action={
          <Button
            asChild
            className="-mr-2 text-muted-foreground"
            size="sm"
            variant="ghost"
          >
            <Link data-testid="home-legendary-event-all" to="/legendary-events">
              {t("home.legendary.allEvents")}
            </Link>
          </Button>
        }
        id="home-legendary-event-heading"
        title={t("home.legendary.title")}
      />
      <Suspense fallback={<Skeleton className="h-36 w-full rounded-2xl" />}>
        <HomeLegendaryEventCompactBody />
      </Suspense>
    </section>
  )
}
