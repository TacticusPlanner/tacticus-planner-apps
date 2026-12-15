import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"

import { toById, useCatalogDataset } from "@/shared/local-data"
import { useEventRewardFormat } from "@/widgets/event-rewards"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import { offerCategories, offerName } from "./library-offers"
import type { LibraryOffer } from "./library-offers"

/**
 * The catalog's offers (empty while the API does not serve them yet), their categories, and the
 * text the search matches: the offer's name, id, category and its rewards' types and labels.
 */
export function useLibraryOffers() {
  const { t, i18n } = useTranslation(["library", "characters"])
  const read = useCatalogDataset("offers")
  const characters = useCatalogDataset("characters", toById)
  const charactersById =
    characters.status === "ready" ? characters.data : undefined
  const eventFormat = useEventRewardFormat()
  // Offers also pay a whole hero (`hero_<unit>`): their portrait, named "Unlock <hero>".
  const format = useMemo<EventRewardFormat>(
    () => ({
      ...eventFormat,
      reward: (rewardType, unitId) => {
        const unit = /^hero_(.+)$/.exec(rewardType)?.[1]
        if (unit === undefined) return eventFormat.reward(rewardType, unitId)
        const name = t(`characters:${unit}` as never, {
          defaultValue: charactersById?.get(unit)?.name ?? unit,
        })
        return {
          label: t("library:offers.reward.heroUnlock", { unit: name }),
          iconUrl: eventFormat.reward(`shards_${unit}`).iconUrl,
        }
      },
    }),
    [eventFormat, charactersById, t]
  )
  const offers = read.status === "ready" ? read.data : undefined
  const categories = useMemo(
    () => (offers ? offerCategories(offers, i18n.language) : []),
    [offers, i18n.language]
  )
  // Built once per dataset and language, so typing in the search does not relabel every reward.
  const searchTexts = useMemo(
    () =>
      new Map(
        (offers ?? []).map((offer) => [
          offer.id,
          [
            offerName(offer.id),
            offer.id,
            offer.category,
            ...offer.rewards.flatMap((reward) => [
              reward.type,
              format.reward(reward.type).label,
            ]),
          ].join(" "),
        ])
      ),
    [offers, format]
  )
  const searchText = useCallback(
    (offer: LibraryOffer) => searchTexts.get(offer.id) ?? offer.id,
    [searchTexts]
  )
  return { read, categories, searchText, format }
}
