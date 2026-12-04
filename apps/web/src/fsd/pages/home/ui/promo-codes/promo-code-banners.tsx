import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Check, Copy, Gift, X } from "lucide-react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import {
  formatShortDate,
  storedPreference,
  useDateLocale,
  useNow,
  useStoredPreference,
} from "@/shared/lib"

import {
  HOME_PROMO_CODES,
  parseDismissedPromoCodes,
  visiblePromoCodes,
} from "../../model/promo-codes"
import type { HomePromoCode } from "../../model/promo-codes"

const DISMISSED_PROMO_CODES = storedPreference("dismissed", "promoCodes")

/** One banner per in-game promo code until it expires. Each is dismissed once per device. */
export function PromoCodeBanners() {
  const nowMs = useNow(60_000)
  const [dismissed, setDismissed] = useStoredPreference(
    DISMISSED_PROMO_CODES,
    parseDismissedPromoCodes
  )
  const promos = visiblePromoCodes(HOME_PROMO_CODES, dismissed, new Date(nowMs))
  return promos.map((promo) => (
    <PromoCodeBanner
      key={promo.code}
      onDismiss={() => setDismissed([...dismissed, promo.code])}
      promo={promo}
    />
  ))
}

type CopyState = "idle" | "copied" | "failed"

function PromoCodeBanner({
  promo,
  onDismiss,
}: {
  promo: HomePromoCode
  onDismiss: () => void
}) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  const [copyState, setCopyState] = useState<CopyState>("idle")

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(promo.code)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  return (
    <Alert data-testid="home-promo-code" variant="info">
      <Gift />
      <AlertTitle>{t("home.promoCode.title")}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>
          {promo.lastDay
            ? t("home.promoCode.bodyUntil", {
                date: formatShortDate(promo.lastDay, dateLocale),
              })
            : t("home.promoCode.body")}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <code
            className="rounded-md border bg-background px-2 py-1 font-mono text-sm font-semibold tracking-wider text-foreground"
            data-testid="home-promo-code-value"
          >
            {promo.code}
          </code>
          <Button onClick={() => void copy()} size="sm">
            {copyState === "copied" ? <Check /> : <Copy />}
            {copyState === "copied"
              ? t("home.promoCode.copied")
              : copyState === "failed"
                ? t("home.promoCode.copyFailed")
                : t("home.promoCode.copy")}
          </Button>
        </div>
      </AlertDescription>
      <AlertAction>
        <Button
          aria-label={t("home.promoCode.dismiss")}
          onClick={onDismiss}
          size="icon-sm"
          variant="ghost"
        >
          <X />
        </Button>
      </AlertAction>
    </Alert>
  )
}
