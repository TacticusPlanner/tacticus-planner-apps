import { lazy, Suspense } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import { LegendaryEventWidgetSkeleton } from "./legendary-event-widget-skeleton"
import { HOME_CARD_ACTION_CLASS } from "../home-card-action"

// The lane, run and reward maths and the objective labels are only for this card, so its body
// arrives in its own chunk (as Your projects' fit counts do); the card shows its skeleton until then.
const LegendaryEventWidgetBody = lazy(() =>
  import("./legendary-event-widget-body").then((m) => ({
    default: m.LegendaryEventWidgetBody,
  }))
)

/** The Legendary Events hub. */
const LE_HUB_PATH = "/legendary-events"

/**
 * Home's "Legendary Event" card (V1's Home LRE widget, in V1's layout): the live event, else the
 * next one, with its run and dates, and from the last sync the event unit's shards toward its next
 * star and each lane's cleared objectives. The header links to the Legendary Events hub.
 */
export function LegendaryEventWidget() {
  const { t } = useTranslation("common")

  return (
    <Card data-testid="home-legendary-event" id="home-legendary-event">
      <CardHeader>
        <CardTitle>{t("home.legendary.title")}</CardTitle>
        <CardAction className={HOME_CARD_ACTION_CLASS}>
          <Button asChild size="sm" variant="ghost">
            <Link data-testid="home-legendary-event-all" to={LE_HUB_PATH}>
              {t("home.legendary.allEvents")}
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<LegendaryEventWidgetSkeleton />}>
          <LegendaryEventWidgetBody />
        </Suspense>
      </CardContent>
    </Card>
  )
}
