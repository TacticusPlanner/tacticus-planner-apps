import { useState } from "react"
import { LogOut, MoreHorizontal, RefreshCw, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Outlet } from "react-router"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Spinner } from "@workspace/ui/components/spinner"

import { useGuildSync } from "@/entities/guild"
import type { RegisteredGuild } from "@/entities/guild"

import { formatRelativeTime } from "@/shared/lib"
import { PageToolbar } from "@/shared/ui"
import { GuildClaimNotice } from "./guild-claim-notice"
import { GuildDevelopmentRoleSwitch } from "./guild-development-role-switch"
import { GuildLeaveDialog } from "./guild-leave-dialog"
import type { GuildOutletContext } from "./guild-outlet-context"
import { GuildPurgeDialog } from "./guild-purge-dialog"

type Props = {
  guild: RegisteredGuild
  onSynced: (guild: RegisteredGuild) => void
  onPurged: () => void
  /** After the caller left the guild in Planner. */
  onLeft: () => void
}

/**
 * The registered-guild view: a page toolbar with Leave guild for every role (a Leader/Co-Leader finds it next
 * to Delete guild in the "…" menu beside Sync guild), the name/tag/level summary, and
 * an `<Outlet/>` for the active tab's content - the Members tab (and any future Guild tabs) are now
 * rendered by the shared app-shell header's section-tabs row (see `section-tabs.tsx`) instead of a tab
 * bar here.
 */
export function GuildRegisteredView({
  guild,
  onSynced,
  onPurged,
  onLeft,
}: Props) {
  const { t, i18n } = useTranslation()
  const [isPurgeDialogOpen, setIsPurgeDialogOpen] = useState(false)
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false)
  const { sync, syncing, coolingDown, errorMessage, suggestLeave } =
    useGuildSync(onSynced)

  const lastSynced = guild.lastSyncSucceededAt
    ? formatRelativeTime(Date.parse(guild.lastSyncSucceededAt), i18n.language)
    : null

  return (
    <div className="flex flex-col gap-4" data-testid="guild-registered">
      <PageToolbar
        actions={
          guild.canSynchronize ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label={t("guild.summary.moreActions")}
                    className="pointer-coarse:size-12"
                    data-testid="guild-more-actions"
                    size="icon"
                    variant="outline"
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    data-testid="guild-leave-open"
                    onSelect={() => setIsLeaveDialogOpen(true)}
                  >
                    <LogOut />
                    {t("guild.summary.leaveGuild")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    data-testid="guild-purge-open"
                    onSelect={() => setIsPurgeDialogOpen(true)}
                    variant="destructive"
                  >
                    <Trash2 />
                    {t("guild.summary.deleteGuild")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                data-testid="guild-sync-button"
                disabled={syncing || coolingDown}
                onClick={sync}
              >
                {syncing ? <Spinner /> : <RefreshCw data-icon="inline-start" />}
                {syncing ? t("guild.summary.syncing") : t("guild.summary.sync")}
              </Button>
            </>
          ) : (
            <Button
              data-testid="guild-leave-open"
              onClick={() => setIsLeaveDialogOpen(true)}
              variant="outline"
            >
              <LogOut data-icon="inline-start" />
              {t("guild.summary.leaveGuild")}
            </Button>
          )
        }
        label={t("guild.summary.actions")}
        testId="guild-toolbar"
      />

      <GuildDevelopmentRoleSwitch guild={guild} onChanged={onSynced} />

      <Card data-testid="guild-summary">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {guild.name}
            <Badge variant="outline">{guild.tag}</Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {t("guild.summary.level", { level: guild.level })}
            {" · "}
            {lastSynced
              ? t("guild.summary.lastSynced", { time: lastSynced })
              : t("guild.summary.neverSynced")}
          </p>
        </CardHeader>
        {errorMessage ? (
          <CardContent>
            <p
              className="text-sm text-destructive"
              data-testid="guild-sync-error"
              role="alert"
            >
              {errorMessage}
            </p>
            {suggestLeave ? (
              <p
                className="text-sm text-muted-foreground"
                data-testid="guild-leave-hint"
              >
                {t("guild.summary.leaveHint")}{" "}
                <Button
                  className="h-auto p-0"
                  onClick={() => setIsLeaveDialogOpen(true)}
                  variant="link"
                >
                  {t("guild.summary.leaveHintAction")}
                </Button>
              </p>
            ) : null}
          </CardContent>
        ) : null}
      </Card>

      <GuildClaimNotice guild={guild} />

      <Outlet
        context={
          { guild, onGuildUpdated: onSynced } satisfies GuildOutletContext
        }
      />

      <GuildPurgeDialog
        open={isPurgeDialogOpen}
        onOpenChange={setIsPurgeDialogOpen}
        onPurged={onPurged}
      />
      <GuildLeaveDialog
        open={isLeaveDialogOpen}
        onOpenChange={setIsLeaveDialogOpen}
        onLeft={onLeft}
      />
    </div>
  )
}
