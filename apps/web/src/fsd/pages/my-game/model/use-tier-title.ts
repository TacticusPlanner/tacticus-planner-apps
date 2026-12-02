import { useTranslation } from "react-i18next"

import type { CollectionTier } from "./collection-view"

/**
 * A tier section's name: the rarity under the Rarity sort, the range of ranks or ability levels up
 * to the rarity's cap under Rank and Abilities (with the rarity as `rarityName`), or the Machines
 * of War and Locked sections' names. `label` names the section for assistive technology.
 */
export function useTierTitle(tier: CollectionTier): {
  title: string
  rarityName?: string
  label: string
} {
  const { t } = useTranslation(["common", "progression"])
  const rarity = (value: string) =>
    t(`progression:rarities.${value}`, { defaultValue: value })
  switch (tier.kind) {
    case "rarity": {
      const title = rarity(tier.rarity)
      return { title, label: title }
    }
    case "rank": {
      const title = t("myGame.collection.tiers.rank", {
        from: t(`progression:ranks.${tier.from}`, { defaultValue: tier.from }),
        to: t(`progression:ranks.${tier.to}`, { defaultValue: tier.to }),
      })
      const rarityName = rarity(tier.rarity)
      return { title, rarityName, label: `${title}, ${rarityName}` }
    }
    case "abilities": {
      const title = t("myGame.collection.tiers.abilities", {
        from: tier.from,
        to: tier.to,
      })
      const rarityName = rarity(tier.rarity)
      return { title, rarityName, label: `${title}, ${rarityName}` }
    }
    case "mows":
    case "locked": {
      const title = t(`myGame.collection.tiers.${tier.kind}`)
      return { title, label: title }
    }
  }
}
