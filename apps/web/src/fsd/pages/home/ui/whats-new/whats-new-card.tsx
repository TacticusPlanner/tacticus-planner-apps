import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Sparkles, X } from "lucide-react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import { formatShortDate } from "@/shared/lib"

import { useWhatsNewUpdate } from "../../model/use-whats-new"
import { whatsNewHref } from "../../model/whats-new"

/** The newest changelog post for two weeks after release, until dismissed or opened on this device. */
export function WhatsNewCard() {
  const { t, i18n } = useTranslation()
  const { update, hide } = useWhatsNewUpdate()
  if (!update) return null
  return (
    <Alert data-testid="home-whats-new" variant="info">
      <Sparkles />
      <AlertTitle>{update.title || t("home.whatsNew.title")}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span className="text-xs">
          {t("home.whatsNew.released", {
            date: formatShortDate(update.publishedAtMs, i18n.language),
          })}
        </span>
        <div className="flex w-full flex-col items-start gap-2 sm:flex-row sm:gap-4">
          {update.excerpt ? (
            <span className="line-clamp-3 sm:flex-1">{update.excerpt}</span>
          ) : null}
          <Button asChild className="shrink-0" size="sm">
            <Link onClick={() => hide(update.id)} to={whatsNewHref(update.id)}>
              {t("home.whatsNew.open")}
            </Link>
          </Button>
        </div>
      </AlertDescription>
      <AlertAction>
        <Button
          aria-label={t("home.whatsNew.dismiss")}
          onClick={() => hide(update.id)}
          size="icon-sm"
          variant="ghost"
        >
          <X />
        </Button>
      </AlertAction>
    </Alert>
  )
}
