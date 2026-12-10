import { useTranslation } from "react-i18next"
import { battleGlyphIcon, traitIcon } from "@workspace/game-catalog"

import { EntityIcon } from "@/shared/ui"

import type { QuestUnitRole } from "../model/quest-team"

const ROLE_ICONS: Record<QuestUnitRole, () => string> = {
  healer: () => traitIcon("Healer"),
  mechanic: () => traitIcon("Mechanic"),
  summoner: () => battleGlyphIcon("summon"),
}

/**
 * A unit's quest roles as small icons beside its name (feedback round 4): the Healer and Mechanic
 * trait icons and the summon glyph, each named for screen readers.
 */
export function QuestRoleIcons({ roles }: { roles: readonly QuestUnitRole[] }) {
  const { t } = useTranslation("quest")
  if (roles.length === 0) return null
  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5"
      data-testid="quest-unit-roles"
    >
      {roles.map((role) => (
        <EntityIcon
          alt={t(`team.roles.${role}`)}
          key={role}
          size="icon-sm"
          src={ROLE_ICONS[role]()}
        />
      ))}
    </span>
  )
}
