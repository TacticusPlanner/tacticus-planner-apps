import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Lock } from "lucide-react"
import { rarityIcon } from "@workspace/game-catalog"

import { EntityIcon } from "@/shared/ui"

import type { CollectionTierSection } from "../../model/collection-view"
import { useTierTitle } from "../../model/use-tier-title"

/**
 * One tier section, shared by the Cards and Roster views: a card whose header bar shows the rarity
 * icon, the tier's name (the rarity, or the range of ranks or ability levels up to its cap with the
 * rarity beside it) and how many units it lists, above the section's units.
 */
export function TierSection({
  section,
  testId,
  children,
}: {
  section: CollectionTierSection
  testId: string
  children: ReactNode
}) {
  const { t } = useTranslation("common")
  const { title, rarityName, label } = useTierTitle(section.tier)
  const { tier } = section
  const count = section.units.length

  return (
    <section
      aria-label={label}
      className="flex flex-col overflow-hidden rounded-lg border bg-card"
      data-testid={testId}
      data-tier={section.id}
    >
      <header
        className="flex h-7.5 shrink-0 items-center gap-2 border-b bg-muted px-2.5"
        data-testid="collection-tier-header"
      >
        {"rarity" in tier ? (
          <EntityIcon
            size="icon"
            src={rarityIcon(tier.rarity)}
            alt=""
            className="shrink-0"
          />
        ) : tier.kind === "locked" ? (
          <Lock
            aria-hidden
            className="size-icon shrink-0 text-muted-foreground"
          />
        ) : null}
        <h2 className="min-w-0 truncate text-sm font-bold">{title}</h2>
        {rarityName === undefined ? null : (
          <span className="min-w-0 truncate text-sm text-muted-foreground">
            {rarityName}
          </span>
        )}
        <span
          className="ms-auto shrink-0 text-sm font-semibold text-muted-foreground tabular-nums"
          aria-label={t("myGame.collection.tiers.count", { count })}
          data-testid="collection-tier-count"
        >
          {count}
        </span>
      </header>
      {children}
    </section>
  )
}
