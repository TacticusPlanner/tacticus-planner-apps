import { useTranslation } from "react-i18next"
import { ExternalLink, MessageSquareText, X } from "lucide-react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import { storedPreference, useNow, useStoredFlag } from "@/shared/lib"

import { isV2SurveyOpen, V2_SURVEY_URL } from "../../model/v2-survey"

const SURVEY_DISMISSED = storedPreference("dismissed", "v2SurveyDec2026")

/** Links the December 2026 V2 survey until it closes. Dismissed once per device. */
export function V2SurveyBanner() {
  const { t } = useTranslation()
  const open = useNow(60_000, isV2SurveyOpen)
  const [dismissed, setDismissed] = useStoredFlag(SURVEY_DISMISSED)
  if (!open || dismissed) return null
  return (
    <Alert data-testid="home-v2-survey" variant="info">
      <MessageSquareText />
      <AlertTitle>{t("home.survey.title")}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>{t("home.survey.body")}</span>
        <Button asChild size="sm">
          <a href={V2_SURVEY_URL} rel="noopener noreferrer" target="_blank">
            {t("home.survey.open")}
            <ExternalLink data-icon="inline-end" />
          </a>
        </Button>
      </AlertDescription>
      <AlertAction>
        <Button
          aria-label={t("home.survey.dismiss")}
          onClick={() => setDismissed(true)}
          size="icon-sm"
          variant="ghost"
        >
          <X />
        </Button>
      </AlertAction>
    </Alert>
  )
}
