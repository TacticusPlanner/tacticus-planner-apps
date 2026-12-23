import { useId } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"

import { useRaidPageVisible } from "../model/use-raid-page-visible"
import { useRaidReadinessShare } from "../model/use-raid-readiness-share"

/** The player's own choice to keep their raid readiness from the guild; every linked member sees it. */
export function GuildRaidReadinessSwitch() {
  const { t } = useTranslation()
  const share = useRaidReadinessShare()
  const isVisible = useRaidPageVisible()
  const id = useId()
  const hintId = useId()

  return (
    <Card data-testid="guild-raid-readiness">
      <CardHeader>
        <CardTitle>{t("guild.raidReadiness.title")}</CardTitle>
        <CardDescription>
          {t("guild.raidReadiness.description")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={id}>{t("guild.raidReadiness.label")}</Label>
            <p className="text-xs text-muted-foreground" id={hintId}>
              {t("guild.raidReadiness.hint")}
            </p>
          </div>
          <Switch
            aria-describedby={hintId}
            checked={share.shared}
            data-testid="guild-raid-readiness-switch"
            disabled={share.loading || share.failed || share.saving}
            id={id}
            onCheckedChange={(on) => void share.setShared(on)}
          />
        </div>
        {share.failed ? (
          <div className="flex items-center gap-3" role="alert">
            <p className="text-sm text-destructive">
              {t("guild.raidReadiness.loadFailed")}
            </p>
            <Button size="sm" variant="outline" onClick={share.retry}>
              {t("guild.retry")}
            </Button>
          </div>
        ) : null}
        {share.saveFailed ? (
          <p className="text-sm text-destructive" role="alert">
            {t("guild.raidReadiness.saveFailed")}
          </p>
        ) : null}
        <Link
          className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline pointer-coarse:py-3"
          data-testid="guild-raid-readiness-open"
          to={
            isVisible("overview")
              ? "/guild/raid/overview"
              : "/guild/raid/your-overview"
          }
        >
          {t("guild.raidReadiness.open")}
        </Link>
      </CardContent>
    </Card>
  )
}
