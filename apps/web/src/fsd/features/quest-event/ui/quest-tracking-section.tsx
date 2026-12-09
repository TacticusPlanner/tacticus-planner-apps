import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Info, X } from "lucide-react"
import {
  Alert,
  AlertAction,
  AlertDescription,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"

import { numberFormat, storedPreference, useStoredFlag } from "@/shared/lib"

const NOTICE_DISMISSED = storedPreference("dismissed", "questApiNotice")

/** Says Tacticus does not share quest progress, so scores are entered by hand. Shown while a quest
 *  runs; dismissed once per device (like the Guild War notice). */
function QuestApiNotice() {
  const { t } = useTranslation("quest")
  const [dismissed, setDismissed] = useStoredFlag(NOTICE_DISMISSED)
  if (dismissed) return null
  return (
    <Alert data-testid="quest-api-notice">
      <Info />
      <AlertDescription>{t("tracking.notice")}</AlertDescription>
      <AlertAction>
        <Button
          aria-label={t("tracking.noticeDismiss")}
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

/**
 * Manual tracking, at the end of the page (Quest rework, item 6; Severyn: the API does not sync
 * quests, so manual input comes second): the no-sync notice while the quest runs, the score with its
 * crates and projection, the attempts, the Quest Bundle toggle and the score table. Before the quest
 * starts (`opensAt`) only the attempts show, with when scores open.
 */
export function QuestTrackingSection({
  live,
  opensAt,
  summary,
  tokens,
  scores,
  bundle,
  bundlePerMedal,
  onBundleChange,
}: {
  live: boolean
  /** When scores open, formatted, for a quest that has not started; else null. */
  opensAt: string | null
  summary: ReactNode
  tokens: ReactNode
  scores: ReactNode
  bundle: boolean
  /** The bundle's shards per medal, for the switch label. */
  bundlePerMedal: number
  /** Null shows the Quest Bundle switch disabled. */
  onBundleChange: ((next: boolean) => void) | null
}) {
  const { t, i18n } = useTranslation("quest")
  return (
    <section
      aria-labelledby="quest-tracking-title"
      className="flex max-w-3xl min-w-0 flex-col gap-4 border-t pt-5"
      data-testid="quest-tracking"
    >
      <div className="space-y-1">
        <h2 className="text-base font-semibold" id="quest-tracking-title">
          {t("tracking.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("tracking.intro")}</p>
      </div>
      {live ? <QuestApiNotice /> : null}
      {opensAt ? null : summary}
      {tokens}
      {opensAt ? (
        <p
          className="rounded-xl border p-3 text-sm text-muted-foreground"
          data-testid="quest-scores-open"
        >
          {t("entry.opens", { when: opensAt })}
        </p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Switch
              checked={bundle}
              disabled={onBundleChange === null}
              id="quest-bundle"
              onCheckedChange={(checked) => onBundleChange?.(checked)}
            />
            <Label className="text-sm font-normal" htmlFor="quest-bundle">
              {t("rewards.bundle", {
                perMedal: numberFormat(i18n.language).format(bundlePerMedal),
              })}
            </Label>
          </div>
          {scores}
        </>
      )}
    </section>
  )
}
