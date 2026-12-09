import { useTranslation } from "react-i18next"
import { gemIcon, legendaryEventResourceIcon } from "@workspace/game-catalog"
import type { ReactElement } from "react"

import { EntityIcon } from "@/shared/ui"

import { CurrencyIcon } from "./run-status-icons"

const INLINE = "inline-block shrink-0 align-text-bottom"

/**
 * The `Trans` components for the run status copy: `<points/>`, `<currency/>`, `<chests/>`,
 * `<shards/>` and `<blackstone/>` draw the game's icon in place of the word, named for screen
 * readers.
 */
export function useResourceIconComponents(
  currencyIcon: string | undefined
): Record<string, ReactElement> {
  const { t } = useTranslation("legendaryEvents")
  const resource = (key: "points" | "chests" | "shards") => (
    <EntityIcon
      alt={t(`runStatus.current.rows.${key}`)}
      className={INLINE}
      size="icon"
      src={legendaryEventResourceIcon(key)}
    />
  )
  return {
    points: resource("points"),
    chests: resource("chests"),
    shards: resource("shards"),
    currency: (
      <CurrencyIcon
        label={t("runStatus.current.rows.currency")}
        src={currencyIcon}
      />
    ),
    blackstone: (
      <EntityIcon
        alt={t("runStatus.blackstone")}
        className={INLINE}
        size="icon"
        src={gemIcon()}
      />
    ),
  }
}
