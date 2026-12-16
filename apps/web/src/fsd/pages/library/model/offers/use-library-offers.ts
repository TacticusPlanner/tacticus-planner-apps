import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  campaignDescriptor,
  characterIcon,
  datamineAssetUrl,
  mowIcon,
} from "@workspace/game-catalog"
import { campaignIdSchema, groupByFaction } from "@workspace/game-domain"
import type { FactionGroup, FactionId, UnitId } from "@workspace/game-domain"

import { dateTimeFormat, useCampaignDisplay } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { useEventRewardFormat } from "@/widgets/event-rewards"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  offerCategories,
  offerCategoryKey,
  offerNameParts,
} from "./library-offers"
import type { LibraryOffer, OfferNameParts } from "./library-offers"
import { featuredHero } from "./offer-event-dates"
import { groupOffersByEvent, offerEvent, offerEventKey } from "./offer-events"
import type { OfferEvent } from "./offer-events"
import { offerRewardUnit } from "./offer-reward-kinds"

/** The game's rank names in order: a faction upgrade's `Rank<N>` is the N-th (1 = Stone I). */
const RANKS = [
  "Stone",
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Diamond",
  "Adamantine",
].flatMap((metal) => [1, 2, 3].map((step) => `${metal}${step}`))

/** A campaign bundle's faction upgrade: a random upgrade a faction's heroes use at a rank (`C` = crafted). */
const FACTION_UPGRADE = /^Upgrades([A-Za-z]+)Rank(\d+)(C?)$/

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

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The catalog's offers (empty while the API does not serve them yet), their categories, the shown
 * name of each offer and category, and the text the search matches: the offer's name, id, category
 * and its rewards' types and labels.
 */
export function useLibraryOffers() {
  const { t, i18n } = useTranslation([
    "library",
    "characters",
    "factions",
    "progression",
    "offerTitles",
    "events",
    "mows",
  ])
  const campaignDisplay = useCampaignDisplay()
  const read = useCatalogDataset("offers")
  const characters = useCatalogDataset("characters", toById)
  const charactersById =
    characters.status === "ready" ? characters.data : undefined
  const mows = useCatalogDataset("mows", toById)
  const mowsById = mows.status === "ready" ? mows.data : undefined
  const hres = useCatalogDataset("hre")
  const eventFormat = useEventRewardFormat()
  const offers = read.status === "ready" ? read.data : undefined
  // The game's drop-table icon for a reward type, as the API serves it on the rewards.
  const iconByType = useMemo(
    () =>
      new Map(
        (offers ?? []).flatMap((offer) =>
          offer.rewards.flatMap((reward) =>
            reward.icon ? [[reward.type, reward.icon] as const] : []
          )
        )
      ),
    [offers]
  )
  // Offers also pay a whole hero (`hero_<unit>`): their portrait, named "Unlock <hero>".
  const format = useMemo<EventRewardFormat>(
    () => ({
      ...eventFormat,
      reward: (rewardType, unitId) => {
        const unit = /^hero_(.+)$/.exec(rewardType)?.[1]
        if (unit === undefined) {
          const display = eventFormat.reward(rewardType, unitId)
          const icon = iconByType.get(rewardType)
          const upgrade = FACTION_UPGRADE.exec(rewardType)
          const rank = RANKS[Number(upgrade?.[2]) - 1]
          return {
            label:
              upgrade?.[1] !== undefined && rank !== undefined
                ? t(
                    upgrade[3]
                      ? "library:offers.reward.factionUpgradeCrafted"
                      : "library:offers.reward.factionUpgrade",
                    {
                      faction: t(`factions:${upgrade[1]}` as never, {
                        defaultValue: upgrade[1],
                      }),
                      rank: t(`progression:ranks.${rank}` as never),
                    }
                  )
                : display.label,
            iconUrl: icon
              ? datamineAssetUrl(`droptables/${icon}.webp`)
              : display.iconUrl,
          }
        }
        const name = t(`characters:${unit}` as never, {
          defaultValue: charactersById?.get(unit)?.name ?? unit,
        })
        return {
          label: t("library:offers.reward.heroUnlock", { unit: name }),
          iconUrl: eventFormat.reward(`shards_${unit}`).iconUrl,
        }
      },
    }),
    [eventFormat, iconByType, charactersById, t]
  )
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
  // A season's name: a month in the player's language, or the season's own (Holidays, Crescendo).
  const seasonName = useCallback(
    (season: string) => {
      const month = MONTHS.indexOf(season)
      return month === -1
        ? t(`library:offers.names.season.${season}` as never, {
            defaultValue: capitalize(season.replaceAll("_", " ")),
          })
        : dateTimeFormat(language, { month: "long" }).format(
            new Date(2026, month, 1)
          )
    },
    [language, t]
  )
  const campaignName = useCallback(
    (groupId: string) => {
      const descriptor = campaignDescriptor(
        campaignIdSchema.parse(groupId),
        "Standard"
      )
      return descriptor ? campaignDisplay.campaignName(descriptor) : groupId
    },
    [campaignDisplay]
  )
  const names = useMemo(() => {
    const unitName = (unit: string) =>
      t(`characters:${unit}` as never, {
        defaultValue: charactersById?.get(unit)?.name ?? unit,
      })
    const withVariant = (name: string, variant: string) =>
      variant === ""
        ? name
        : t("library:offers.names.variant", { name, variant })
    // The title the game's shop shows for the offer (generated from the datamine), where it has one.
    // Looked up along the language chain (`en-US`, then `en`): resources load by language only.
    // A Blackstone daily deal (`…_gems`) has the title of its real-money twin.
    const gameTitle = (offer: LibraryOffer): string | undefined =>
      [offer.id, offer.id.replace(/_gems$/, "")]
        .flatMap((id) =>
          i18n.languages.map((code): unknown =>
            i18n.getResource(code, "offerTitles", id)
          )
        )
        .find(
          (title): title is string => typeof title === "string" && title !== ""
        )
    const calendarDay = (parts: { season: string; day: number }) =>
      parts.season === "advent" || parts.season === "blackstoneWeek"
        ? t(`library:offers.names.calendar.${parts.season}`, { day: parts.day })
        : t("library:offers.names.calendar.seasonal", {
            season: seasonName(parts.season),
            day: parts.day,
          })
    const campaignDetails = (
      parts: Extract<OfferNameParts, { kind: "campaign" }>
    ) =>
      [
        parts.rarity === null
          ? ""
          : parts.rarity === "rareToEpic"
            ? t("library:offers.names.campaign.rareToEpic")
            : t(`progression:rarities.${parts.rarity}` as never),
        parts.size === null
          ? ""
          : t(`library:offers.names.campaign.size.${parts.size}`),
      ]
        .filter((detail) => detail !== "")
        .join(", ")
    const format = (parts: OfferNameParts, offer: LibraryOffer): string => {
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
        case "progressChest": {
          const name = t(
            parts.crate
              ? "library:offers.names.progressCrate"
              : "library:offers.names.progressChest",
            { number: parts.number }
          )
          return parts.week === null
            ? name
            : t("library:offers.names.week", { name, week: parts.week })
        }
        case "shopChest":
          return t(`library:offers.names.shopChest.${parts.tier}`)
        case "refill":
          return t(`library:offers.names.refill.${parts.resource}`, {
            pack: parts.pack,
            step: parts.step,
          })
        case "calendar":
          return withVariant(calendarDay(parts), parts.variant)
        case "powerLevel":
          return withVariant(
            t("library:offers.names.powerLevel", { level: parts.level }),
            parts.variant
          )
        case "campaign": {
          const campaign = campaignName(parts.groupId)
          if (parts.offer === "heroUnlock") {
            const heroes = offer.rewards.flatMap((reward) => {
              const hero = /^hero_(.+)$/.exec(reward.type)?.[1]
              return hero === undefined ? [] : [unitName(hero)]
            })
            return t("library:offers.names.campaign.heroUnlock", {
              campaign,
              heroes: heroes.join(", "),
            })
          }
          return withVariant(
            t(`library:offers.names.campaign.${parts.offer}`, { campaign }),
            campaignDetails(parts)
          )
        }
        case "words": {
          const text = parts.words
            .map((word) => ("unit" in word ? unitName(word.unit) : word.text))
            .join(" ")
          return text.charAt(0).toUpperCase() + text.slice(1)
        }
      }
    }
    // What tells apart offers that share the game's title: the day of a calendar offer, the level of a
    // Power Level offer, the event of a Quest bundle, a campaign offer's campaign, rarity and size, the built name
    // of another event offer. A name built
    // from the id's words adds nothing (the price tells those apart).
    const titleDetail = (parts: OfferNameParts, built: string): string => {
      switch (parts.kind) {
        case "calendar":
          return calendarDay(parts)
        case "powerLevel":
          return t("library:offers.names.powerLevel", { level: parts.level })
        case "questBundle":
          return t("library:offers.names.eventNumber", { number: parts.number })
        case "campaign":
          return [campaignName(parts.groupId), campaignDetails(parts)]
            .filter((detail) => detail !== "")
            .join(", ")
        case "words":
          return ""
        default:
          return built
      }
    }
    // The game's own title leads where its shop has one; a campaign hero unlock keeps its built name,
    // which lists the heroes the game's generic unlock title leaves out.
    const name = (parts: OfferNameParts, offer: LibraryOffer): string => {
      const built = format(parts, offer)
      const title = gameTitle(offer)
      return title === undefined ||
        (parts.kind === "campaign" && parts.offer === "heroUnlock")
        ? built
        : withVariant(title, titleDetail(parts, built))
    }
    const isUnit = (word: string) => charactersById?.has(word) ?? false
    return new Map(
      (offers ?? []).map((offer) => [
        offer.id,
        name(offerNameParts(offer.id, isUnit), offer),
      ])
    )
  }, [offers, charactersById, t, i18n, seasonName, campaignName])
  const nameOf = useCallback(
    (offer: Pick<LibraryOffer, "id">) => names.get(offer.id) ?? offer.id,
    [names]
  )
  // A character's or MoW's name in the player's language.
  const unitName = useCallback(
    (unit: string) =>
      charactersById?.has(unit as UnitId)
        ? t(`characters:${unit}` as never, {
            defaultValue: charactersById.get(unit as UnitId)?.name ?? unit,
          })
        : t(`mows:${unit}` as never, {
            defaultValue: mowsById?.get(unit as UnitId)?.name ?? unit,
          }),
    [charactersById, mowsById, t]
  )
  // The featured hero of each battle pass, Quest event, Hero Release Event and Legendary Event pass:
  // the HRE's own hero (by its event number), else the hero whose shards the event's offers pay most.
  const eventHeroes = useMemo(() => {
    const hreHeroes = new Map(
      (hres.status === "ready" ? hres.data : []).flatMap(
        (event): [number, string][] => {
          // The served HRE carries its event number (`trackingEventNumber`) past the typed fields.
          const number: unknown = (event as { trackingEventNumber?: unknown })
            .trackingEventNumber
          return typeof number === "number" ? [[number, event.heroId]] : []
        }
      )
    )
    return new Map(
      groupOffersByEvent(offers ?? []).flatMap((group): [string, string][] => {
        const { event } = group
        if (
          event === null ||
          !["battlePass", "quest", "hre", "legendaryEvent"].includes(event.kind)
        )
          return []
        const hero =
          (event.kind === "hre" ? hreHeroes.get(event.number) : undefined) ??
          featuredHero(group)
        return hero === undefined ? [] : [[group.key, hero]]
      })
    )
  }, [offers, hres])
  // An event's own name, before its featured hero.
  const baseEventName = useCallback(
    (event: OfferEvent): string => {
      switch (event.kind) {
        case "season":
          return t("library:offers.events.names.season", {
            season: seasonName(event.season),
            edition: event.edition,
          })
        case "advent":
          return t("library:offers.events.names.advent", { year: event.year })
        case "hse": {
          // The Events calendar's name for the HSE where it has one (its ids are kebab-case).
          const words = event.event.replace("rapidassault", "rapid_assault")
          return t(
            `events:definitions.hse-${words.replaceAll("_", "-")}` as never,
            { defaultValue: capitalize(words.replaceAll("_", " ")) }
          )
        }
        case "campaignEvent":
          return campaignName(event.groupId)
        case "blackstoneWeek":
          return t("library:offers.events.names.blackstoneWeek")
        default:
          return t(`library:offers.events.names.${event.kind}`, {
            number: event.number,
          })
      }
    },
    [t, seasonName, campaignName]
  )
  const eventName = useCallback(
    (event: OfferEvent): string => {
      const hero = eventHeroes.get(offerEventKey(event))
      const name = baseEventName(event)
      return hero === undefined
        ? name
        : t("library:offers.events.names.withHero", {
            name,
            hero: unitName(hero),
          })
    },
    [t, baseEventName, eventHeroes, unitName]
  )
  // The characters and MoWs whose shards or unlock some offer pays, by faction, for the Unit filter.
  const unitGroups = useMemo((): FactionGroup[] => {
    const units = new Set(
      (offers ?? []).flatMap((offer) =>
        offer.rewards.flatMap((reward) => offerRewardUnit(reward.type) ?? [])
      )
    )
    const members: { id: UnitId; name: string; faction: FactionId }[] = [
      ...(charactersById?.values() ?? []),
      ...(mowsById?.values() ?? []),
    ]
      .filter((record) => units.has(record.id))
      .map((record) => ({
        id: record.id,
        name: unitName(record.id),
        faction: record.faction,
      }))
    return groupByFaction(
      members.toSorted((a, b) => a.name.localeCompare(b.name, i18n.language)),
      (factionId) =>
        t(`factions:${factionId}` as never, { defaultValue: factionId })
    )
  }, [offers, charactersById, mowsById, unitName, t, i18n.language])
  const unitIcon = useCallback(
    (unit: UnitId) =>
      charactersById?.has(unit) ? characterIcon(unit) : mowIcon(unit),
    [charactersById]
  )
  // Built once per dataset and language, so typing in the search does not relabel every reward.
  const searchTexts = useMemo(() => {
    const eventNameOf = (offer: LibraryOffer) => {
      const event = offerEvent(offer)
      return event === null ? "" : eventName(event)
    }
    return new Map(
      (offers ?? []).map((offer) => [
        offer.id,
        [
          names.get(offer.id) ?? "",
          offer.id,
          offer.category,
          categoryLabel(offer.category),
          eventNameOf(offer),
          ...offer.rewards.flatMap((reward) => [
            reward.type,
            format.reward(reward.type).label,
          ]),
        ].join(" "),
      ])
    )
  }, [offers, format, names, categoryLabel, eventName])
  const searchText = useCallback(
    (offer: LibraryOffer) => searchTexts.get(offer.id) ?? offer.id,
    [searchTexts]
  )
  return {
    read,
    categories,
    categoryLabel,
    nameOf,
    searchText,
    format,
    eventName,
    unitGroups,
    unitIcon,
  }
}
