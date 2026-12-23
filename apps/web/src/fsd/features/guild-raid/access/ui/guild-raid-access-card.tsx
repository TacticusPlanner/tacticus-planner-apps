import { useId } from "react"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import type {
  GuildRaidAccessLevel,
  GuildRaidAccessSettings,
  RegisteredGuild,
} from "@/entities/guild"
import { ConfirmationDialog } from "@/shared/ui"

import {
  callerRaidAccessKey,
  RAID_ACCESS_LEVELS,
  raidAccessLevelKey,
} from "../model/raid-access-levels"
import { useGuildRaidAccessForm } from "../model/use-guild-raid-access-form"

type Props = {
  guild: RegisteredGuild
  onGuildUpdated: (guild: RegisteredGuild) => void
}

/**
 * How much of the guild's raid hits Officers and Members read, and what the caller reads. Everyone sees the same
 * card; a confirmed Leader or Co-Leader (`canManageMembers`) gets a select per role, which saves as it changes.
 */
export function GuildRaidAccessCard({ guild, onGuildUpdated }: Props) {
  const { t } = useTranslation()
  const form = useGuildRaidAccessForm(guild, onGuildUpdated)
  const callerLevel =
    guild.callerRaidAccess === "GuildAggregates"
      ? null
      : t(raidAccessLevelKey(guild.callerRaidAccess))

  return (
    <Card data-testid="guild-raid-access">
      <CardHeader>
        <CardTitle>{t("guild.raidAccess.title")}</CardTitle>
        <CardDescription>{t("guild.raidAccess.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {(["officer", "member"] as const).map((role) => (
            <RoleLevel
              disabled={form.pending}
              editable={guild.canManageMembers}
              key={role}
              level={form.levels[role]}
              role={role}
              onChange={(level) => form.choose(role, level)}
            />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("guild.raidAccess.leadersAlways")}
        </p>
        <p className="text-sm" data-testid="guild-raid-access-caller">
          {t(
            callerRaidAccessKey(guild.callerRaidAccess, guild.callerClaimState),
            {
              level: callerLevel,
            }
          )}
        </p>
        {form.failed ? (
          <p className="text-sm text-destructive" role="alert">
            {t("guild.raidAccess.saveFailed")}
          </p>
        ) : null}
      </CardContent>

      <ConfirmationDialog
        cancelLabel={t("guild.raidAccess.confirmWholeGuild.cancel")}
        confirmLabel={t("guild.raidAccess.confirmWholeGuild.confirm")}
        confirmVariant="default"
        data-testid="guild-raid-access-confirm"
        description={t("guild.raidAccess.confirmWholeGuild.description")}
        open={form.confirming}
        title={t("guild.raidAccess.confirmWholeGuild.title")}
        onCancel={form.cancel}
        onConfirm={form.confirm}
      />
    </Card>
  )
}

function RoleLevel({
  role,
  level,
  editable,
  disabled,
  onChange,
}: {
  role: keyof GuildRaidAccessSettings
  level: GuildRaidAccessLevel
  editable: boolean
  disabled: boolean
  onChange: (level: GuildRaidAccessLevel) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const label = t(`guild.raidAccess.roles.${role}`)

  if (!editable) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{label}</span>
        <span
          className="text-sm text-muted-foreground"
          data-testid={`guild-raid-access-${role}`}
        >
          {t(raidAccessLevelKey(level))}
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        disabled={disabled}
        value={level}
        onValueChange={(value) => onChange(value as GuildRaidAccessLevel)}
      >
        <SelectTrigger
          className="w-full"
          data-testid={`guild-raid-access-${role}`}
          id={id}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {RAID_ACCESS_LEVELS.map((option) => (
            <SelectItem key={option} value={option}>
              {t(raidAccessLevelKey(option))}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
