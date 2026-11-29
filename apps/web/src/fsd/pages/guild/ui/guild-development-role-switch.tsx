import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import {
  invalidateGuildMembers,
  setDevelopmentGuildRole,
} from "@/entities/guild"
import type { GuildRole, RegisteredGuild } from "@/entities/guild"
import { guildRaidPerformanceKeys } from "@/entities/guild-raid/performance"

type Props = {
  guild: RegisteredGuild
  onChanged: (guild: RegisteredGuild) => void
}

const ROLES = [
  "Leader",
  "CoLeader",
  "Officer",
  "Member",
] as const satisfies readonly GuildRole[]

const roleLabelKeys = {
  Leader: "guild.roles.leader",
  CoLeader: "guild.roles.coLeader",
  Officer: "guild.roles.officer",
  Member: "guild.roles.member",
} as const satisfies Record<GuildRole, string>

const GAME_ROLE = "game"

/**
 * Development builds only: a picker for the role the caller sees their guild as (`PUT guild/development/role`).
 * `import.meta.env.DEV` is false in a production build, so Vite drops the picker from the bundle, and the API
 * answers 404 outside Development anyway.
 */
export function GuildDevelopmentRoleSwitch(props: Props) {
  return import.meta.env.DEV ? <RoleSwitch {...props} /> : null
}

function RoleSwitch({ guild, onChanged }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: setDevelopmentGuildRole,
    onSuccess: async (updated) => {
      onChanged(updated)
      // The role decides the raid access, so the Guild Raid figures read before the switch are out of date.
      await Promise.all([
        invalidateGuildMembers(queryClient),
        queryClient.invalidateQueries({
          queryKey: guildRaidPerformanceKeys.all,
        }),
      ])
    },
  })

  return (
    <div
      className="border-warning/60 flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-sm"
      data-testid="guild-development-role-switch"
    >
      <span className="font-medium">{t("guild.developmentRole.label")}</span>
      <Select
        disabled={mutation.isPending}
        onValueChange={(value) =>
          mutation.mutate(value === GAME_ROLE ? null : (value as GuildRole))
        }
        value={guild.callerRole}
      >
        <SelectTrigger
          aria-label={t("guild.developmentRole.label")}
          className="w-40"
          data-testid="guild-development-role-select"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {ROLES.map((role) => (
            <SelectItem key={role} value={role}>
              {t(roleLabelKeys[role])}
            </SelectItem>
          ))}
          <SelectItem value={GAME_ROLE}>
            {t("guild.developmentRole.gameRole")}
          </SelectItem>
        </SelectContent>
      </Select>
      <span className="text-muted-foreground">
        {t("guild.developmentRole.hint")}
      </span>
      {mutation.isError ? (
        <span className="text-destructive" role="alert">
          {t("guild.developmentRole.error")}
        </span>
      ) : null}
    </div>
  )
}
