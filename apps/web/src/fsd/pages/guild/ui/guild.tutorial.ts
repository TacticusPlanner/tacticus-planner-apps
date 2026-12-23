import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import { useTourPageSteps } from "@/shared/tour"

type StepKey =
  | "summary"
  | "actions"
  | "members"
  | "players"
  | "raidAccess"
  | "raidDefaults"
  | "raidReadiness"
  | "apiKey"
  | "tokensPerSeason"
  | "tokensBands"
  | "tokensPersonal"

/**
 * Joyride tours for the Guild tabs. Both start with the guild summary and the Sync / Delete actions
 * (an optional step: only a Leader or Co-Leader sees them). Members then covers the member table on
 * desktop or the member cards on mobile (optional: neither renders for an empty guild). Each Settings category
 * has its own tour: General covers the Players table or cards (optional: only a confirmed leader sees them) and
 * the Guild API key card; Raid the Raid access card and the Raid defaults card (optional: only a
 * confirmed leader sees it); Tokens the Tokens card's three sections; Personal the Raid readiness switch.
 */
export function useGuildTutorial(
  tab:
    | "members"
    | "settingsGeneral"
    | "settingsRaid"
    | "settingsTokens"
    | "settingsPersonal"
) {
  const { t } = useTranslation()

  const steps = useMemo(() => {
    const step = (target: string, key: StepKey, optional = false): Step => ({
      target: `[data-testid="${target}"]`,
      title: t(`tour.guild.steps.${key}.title`),
      content: t(`tour.guild.steps.${key}.content`),
      ...(optional ? { data: { optional: true } } : {}),
    })
    const lead = [
      step("guild-summary", "summary"),
      step("guild-toolbar", "actions", true),
    ]
    if (tab === "settingsGeneral") {
      return {
        desktop: [
          ...lead,
          step("guild-players-table", "players", true),
          step("guild-settings-api-key", "apiKey"),
        ],
        mobile: [
          ...lead,
          step("guild-players-cards", "players", true),
          step("guild-settings-api-key", "apiKey"),
        ],
      }
    }
    if (tab === "settingsRaid") {
      const raid = [
        ...lead,
        step("guild-raid-access", "raidAccess"),
        step("guild-raid-defaults", "raidDefaults", true),
      ]
      return { desktop: raid, mobile: raid }
    }
    if (tab === "settingsTokens") {
      const tokens = [
        ...lead,
        step("guild-raid-tokens-per-season", "tokensPerSeason", true),
        step("guild-raid-tokens-bands", "tokensBands", true),
        step("guild-raid-tokens-personal", "tokensPersonal", true),
      ]
      return { desktop: tokens, mobile: tokens }
    }
    if (tab === "settingsPersonal") {
      const personal = [...lead, step("guild-raid-readiness", "raidReadiness")]
      return { desktop: personal, mobile: personal }
    }
    return {
      desktop: [...lead, step("guild-members-table", "members", true)],
      mobile: [...lead, step("guild-members-cards", "members", true)],
    }
  }, [t, tab])

  useTourPageSteps(steps)
}
