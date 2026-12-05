import { CircleCheck, Download, MonitorSmartphone, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import { useAnalyticsActions } from "@/shared/analytics"

import { useAppInstall } from "../model/use-app-install"
import { useInstallGuide } from "../model/use-install-guide"
import { InstallAppDialog } from "./install-app-dialog"

/** Home's install offer, a dismissable banner like Home's other banners: one tap where the browser
 *  has an install prompt, else the guide. Once the app is installed during the visit it turns into
 *  the shortcuts tip. Dismissing hides it for good on this device; the account menu's Install app
 *  stays. */
export function InstallAppCard() {
  const { t } = useTranslation()
  const install = useAppInstall()
  const guide = useInstallGuide("homeCard", install)
  const { captureEvent } = useAnalyticsActions()

  if (!install.showCard) return null

  const dismiss = () => {
    if (!install.justInstalled) {
      captureEvent({
        type: "app_install_card_dismissed",
        platform: install.platform,
      })
    }
    install.dismissCard()
  }

  return (
    <Alert data-testid="app-install-card" variant="info">
      {install.justInstalled ? <CircleCheck /> : <MonitorSmartphone />}
      <AlertTitle>
        {install.justInstalled
          ? t("appInstall.card.installedTitle")
          : t("appInstall.card.title")}
      </AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>
          {install.justInstalled
            ? t("appInstall.card.installedBody")
            : t("appInstall.card.body")}
        </span>
        {install.justInstalled ? null : install.canPrompt ? (
          <Button onClick={() => void guide.runPrompt()} size="sm">
            <Download />
            {t("appInstall.install")}
          </Button>
        ) : (
          <Button onClick={() => guide.openGuide()} size="sm">
            {t("appInstall.card.howTo")}
          </Button>
        )}
      </AlertDescription>
      <AlertAction>
        <Button
          aria-label={t("appInstall.card.dismiss")}
          onClick={dismiss}
          size="icon-sm"
          variant="ghost"
        >
          <X />
        </Button>
      </AlertAction>
      <InstallAppDialog
        install={install}
        onOpenChange={guide.setGuideOpen}
        open={guide.guideOpen}
        runPrompt={guide.runPrompt}
      />
    </Alert>
  )
}
