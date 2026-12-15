import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"

import { dateTimeFormat } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { useEventRewardFormat } from "@/widgets/event-rewards"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  offerCategories,
  offerCategoryKey,
  offerNameParts,
} from "./library-offers"
import type { LibraryOffer, OfferNameParts } from "./library-offers"

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
]

/**
 * The catalog's offers (empty while the API does not serve them yet), their categories, the shown
 * name of each offer and category, and the text the search matches: the offer's name, id, category
 * and its rewards' types and labels.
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
  const language = i18n.language
  const categoryLabel = useCallback(
    (category: string) =>
      t(`library:offers.categories.${offerCategoryKey(category)}` as never, {
        defaultValue: category,
      }),
    [t]
  )
  const categories = useMemo(
    () => (offers ? offerCategories(offers, language, categoryLabel) : []),
    [offers, language, categoryLabel]
  )
  const names = useMemo(() => {
    const unitName = (unit: string) =>
      t(`characters:${unit}` as never, {
        defaultValue: charactersById?.get(unit)?.name ?? unit,
      })
    const monthFormat = dateTimeFormat(language, { month: "long" })
    const seasonName = (season: string) => {
      const month = MONTHS.indexOf(season)
      return month === -1
        ? t(`library:offers.names.season.${season}` as never, {
            defaultValue: season.charAt(0).toUpperCase() + season.slice(1),
          })
        : monthFormat.format(new Date(2026, month, 1))
    }
    const withVariant = (name: string, variant: string) =>
      variant === ""
        ? name
        : t("library:offers.names.variant", { name, variant })
    const format = (parts: OfferNameParts): string => {
      switch (parts.kind) {
        case "battlePass":
          return t(`library:offers.names.battlePass.${parts.track}`, {
            number: parts.number,
          })
        case "questBundle":
          return t("library:offers.names.questBundle", { number: parts.number })
        case "hre": {
          let name: string = t(`library:offers.names.hre.${parts.offer}`)
          if (parts.number !== null)
            name = t("library:offers.names.event", {
              name,
              number: parts.number,
            })
          if (parts.week !== null)
            name = t("library:offers.names.week", { name, week: parts.week })
          return name
        }
        case "hreDaily":
          return t(`library:offers.names.hreDaily.${parts.variant}`)
        case "calendar":
          return withVariant(
            parts.season === "advent"
              ? t("library:offers.names.calendar.advent", { day: parts.day })
              : t("library:offers.names.calendar.seasonal", {
                  season: seasonName(parts.season),
                  day: parts.day,
                }),
            parts.variant
          )
        case "powerLevel":
          return withVariant(
            t("library:offers.names.powerLevel", { level: parts.level }),
            parts.variant
          )
        case "words": {
          const text = parts.words
            .map((word) => ("unit" in word ? unitName(word.unit) : word.text))
            .join(" ")
          return text.charAt(0).toUpperCase() + text.slice(1)
        }
      }
    }
    const isUnit = (word: string) => charactersById?.has(word) ?? false
    return new Map(
      (offers ?? []).map((offer) => [
        offer.id,
        format(offerNameParts(offer.id, isUnit)),
      ])
    )
  }, [offers, charactersById, language, t])
  const nameOf = useCallback(
    (offer: Pick<LibraryOffer, "id">) => names.get(offer.id) ?? offer.id,
    [names]
  )
  // Built once per dataset and language, so typing in the search does not relabel every reward.
  const searchTexts = useMemo(
    () =>
      new Map(
        (offers ?? []).map((offer) => [
          offer.id,
          [
            names.get(offer.id) ?? "",
            offer.id,
            offer.category,
            categoryLabel(offer.category),
            ...offer.rewards.flatMap((reward) => [
              reward.type,
              format.reward(reward.type).label,
            ]),
          ].join(" "),
        ])
      ),
    [offers, format, names, categoryLabel]
  )
  const searchText = useCallback(
    (offer: LibraryOffer) => searchTexts.get(offer.id) ?? offer.id,
    [searchTexts]
  )
  return { read, categories, categoryLabel, nameOf, searchText, format }
}
