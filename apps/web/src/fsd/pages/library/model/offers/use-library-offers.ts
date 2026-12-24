import { useCallback, useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  campaignDescriptor,
  characterIcon,
  datamineAssetUrl,
  eventIcon,
  gameMenuIcon,
  gemIcon,
  heroReleaseChestIcon,
  legendaryEventResourceIcon,
  mowIcon,
} from "@workspace/game-catalog"
import { campaignIdSchema, groupByFaction } from "@workspace/game-domain"
import type { FactionGroup, FactionId, UnitId } from "@workspace/game-domain"

import {
  dateTimeFormat,
  useCampaignDisplay,
  useNumberFormat,
} from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { useEventRewardFormat } from "@/widgets/event-rewards"
import type { EventRewardFormat, RewardDisplay } from "@/widgets/event-rewards"

import {
  offerCategories,
  offerCategoryKey,
  offerNameParts,
} from "./library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
  OfferNameParts,
} from "./library-offers"
import { offerDeals } from "./offer-deals"
import { featuredHero } from "./offer-event-dates"
import { offerEvent, offerEventKey, seasonMonth } from "./offer-events"
import type { OfferEvent } from "./offer-events"
import { hseOccurrences } from "./offer-hse"
import { featuredCurrencyIcon, offerRewardIcon } from "./offer-reward-icons"
import { offerRewardAmountKind, offerRewardName } from "./offer-reward-names"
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

/** A crate of faction upgrades for a span of ranks (`dropTableUpgradesNecronsRank3To5C`). */
const FACTION_UPGRADE_RANGE = /^dropTableUpgrades([A-Za-z]+)Rank(\d+)To(\d+)C?$/

/** The events that are about one hero. */
const HERO_EVENTS: ReadonlySet<OfferEvent["kind"]> = new Set([
  "battlePass",
  "quest",
  "hre",
  "legendaryEvent",
])

/** The game's icon for an event kind no hero, faction or home screen medallion stands for. */
const EVENT_KIND_ICONS: Record<OfferEvent["kind"], string | undefined> = {
  season: eventIcon("anniversary-event", "ShopEvent"),
  advent: eventIcon("spoils-of-grotmas-shop", "ShopEvent"),
  blackstoneWeek: gemIcon(),
  battlePass: eventIcon("battle-pass", "BattlePass"),
  hre: gameMenuIcon("heroReleaseEvent"),
  quest: gameMenuIcon("quests"),
  legendaryEvent: gameMenuIcon("legendaryEvent"),
  campaignEvent: gameMenuIcon("campaignEvent"),
  hse: gameMenuIcon("homeScreenEvent"),
}

/** The game's icon for a kind of event, for the Event filter and an event with none of its own. */
export const offerEventKindIcon = (kind: OfferEvent["kind"]) =>
  EVENT_KIND_ICONS[kind]

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

/** The reward labels and icons of the offers; a name fits its amount (`count`) when given. */
export type OfferRewardFormat = Omit<EventRewardFormat, "reward"> & {
  reward: (rewardType: string, count?: number) => RewardDisplay
  /** The amount before a reward's name ("50", "2–4", "+10%"); null for one that has none. */
  amount: (
    reward: Pick<LibraryOfferReward, "type" | "min" | "max">
  ) => string | null
}

/**
 * The catalog's offers as deals (empty while the API does not serve them yet), their categories, the
 * shown name of each offer and category, each event's name, icon and hero, and the text the search
 * matches: the offer's name, id, category and its rewards' types and labels.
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
    "shops",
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
  const percent = useNumberFormat({ style: "percent", signDisplay: "always" })
  const offers = read.status === "ready" ? read.data : undefined
  const deals = useMemo(() => offerDeals(offers ?? []), [offers])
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
  // Offers also pay what no other page shows: a whole hero (`hero_<unit>`), a faction's upgrades, random
  // rolls and passes' bonuses.
  const format = useMemo<OfferRewardFormat>(() => {
    const factionName = (faction: string) =>
      t(`factions:${faction}` as never, { defaultValue: faction })
    const rankName = (number: string | undefined): string | undefined => {
      const rank = RANKS[Number(number) - 1]
      return rank === undefined
        ? undefined
        : t(`progression:ranks.${rank}` as never)
    }
    const upgradeName = (rewardType: string): string | undefined => {
      const upgrade = FACTION_UPGRADE.exec(rewardType)
      const range = FACTION_UPGRADE_RANGE.exec(rewardType)
      const faction = upgrade?.[1] ?? range?.[1]
      const rank = rankName(upgrade?.[2] ?? range?.[2])
      if (faction === undefined || rank === undefined) return undefined
      if (range)
        return t("library:offers.reward.factionUpgradeRange", {
          faction: factionName(faction),
          from: rank,
          to: rankName(range[3]) ?? "",
        })
      return t(
        upgrade?.[3]
          ? "library:offers.reward.factionUpgradeCrafted"
          : "library:offers.reward.factionUpgrade",
        { faction: factionName(faction), rank }
      )
    }
    const reward = (rewardType: string, count = 1): RewardDisplay => {
      const unit = /^hero_(.+)$/.exec(rewardType)?.[1]
      if (unit !== undefined)
        return {
          label: t("library:offers.reward.heroUnlock", {
            unit: t(`characters:${unit}` as never, {
              defaultValue: charactersById?.get(unit)?.name ?? unit,
            }),
          }),
          iconUrl: eventFormat.reward(`shards_${unit}`).iconUrl,
        }
      const name =
        upgradeName(rewardType) ??
        offerRewardName(rewardType, count, {
          t,
          labelOf: (type) => eventFormat.reward(type, undefined, count).label,
        })
      const display = eventFormat.reward(rewardType, undefined, count)
      const icon = iconByType.get(rewardType)
      return {
        label: name ?? display.label,
        iconUrl: icon
          ? datamineAssetUrl(`droptables/${icon}.webp`)
          : (display.iconUrl ?? offerRewardIcon(rewardType)),
        ...(name === undefined && display.unnamed ? { unnamed: true } : {}),
      }
    }
    const amount: OfferRewardFormat["amount"] = ({ type, min, max }) => {
      const kind = offerRewardAmountKind(type)
      if (kind === "none") return null
      const text = (value: number) =>
        kind === "percent"
          ? percent.format(value / 100)
          : eventFormat.number(value)
      return min === max ? text(min) : `${text(min)}–${text(max)}`
    }
    return { ...eventFormat, reward, amount }
  }, [eventFormat, iconByType, charactersById, percent, t])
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
      const month = seasonMonth(season)
      return month === undefined
        ? t(`library:offers.names.season.${season}` as never, {
            defaultValue: capitalize(season.replaceAll("_", " ")),
          })
        : dateTimeFormat(language, { month: "long" }).format(
            new Date(2026, month - 1, 1)
          )
    },
    [language, t]
  )
  // The Events calendar's name for a home screen event, with what tells its versions apart.
  const hseName = useCallback(
    (event: string): string => {
      if (event === "11th_edition")
        return t("library:offers.events.names.eleventhEdition")
      return hseOccurrences(event)
        .map(({ definitionId, variant, factionId }) => {
          const name: string = t(
            `events:definitions.${definitionId}` as never,
            {
              defaultValue: capitalize(event.replaceAll("_", " ")),
            }
          )
          if (factionId === undefined && variant === undefined) return name
          const detail: string =
            factionId === undefined
              ? t(`library:offers.events.hseVariants.${variant}` as never, {
                  defaultValue: variant,
                })
              : t(`factions:${factionId}` as never, { defaultValue: factionId })
          return t("library:offers.names.variant", { name, variant: detail })
        })
        .join(" / ")
    },
    [t]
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
  // An event's own name, before its featured hero.
  const baseEventName = useCallback(
    (event: OfferEvent): string => {
      switch (event.kind) {
        case "season":
          // Crescendo has a number, not a year: the game runs one at a time.
          return Number(event.edition) < 1000
            ? seasonName(event.season)
            : t("library:offers.events.names.season", {
                season: seasonName(event.season),
                edition: event.edition,
              })
        case "advent":
          return t("library:offers.events.names.advent", { year: event.year })
        case "hse":
          return hseName(event.event)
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
    [t, seasonName, campaignName, hseName]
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
          // The rest of the id is the game's own code for who sees the offer (`M1 CURE`).
          return parts.variant.endsWith("free")
            ? t("library:offers.names.freeGift", { name: calendarDay(parts) })
            : calendarDay(parts)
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
        case "hse":
          return t(`library:offers.names.hse.${parts.offer}`, {
            event: hseName(parts.event),
          })
        case "season":
          return t(`library:offers.names.seasonOffer.${parts.offer}`, {
            season: baseEventName({
              kind: "season",
              season: parts.season,
              edition: parts.edition,
              day: null,
            }),
          })
        case "legendaryEventPass":
          return t("library:offers.names.legendaryEventPass", {
            number: parts.number,
          })
        case "loyalty":
          return t(`library:offers.names.loyalty.${parts.offer}`)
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
    // from the id's words or its event adds nothing (the event's group and the price tell those apart).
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
        case "hse":
        case "season":
        case "legendaryEventPass":
        case "loyalty":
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
  }, [
    offers,
    charactersById,
    t,
    i18n,
    seasonName,
    campaignName,
    hseName,
    baseEventName,
  ])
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
    const byEvent = new Map<string, { event: OfferEvent; of: LibraryOffer[] }>()
    for (const offer of offers ?? []) {
      const event = offerEvent(offer)
      if (event === null || !HERO_EVENTS.has(event.kind)) continue
      const key = offerEventKey(event)
      const known = byEvent.get(key)
      if (known) known.of.push(offer)
      else byEvent.set(key, { event, of: [offer] })
    }
    return new Map(
      [...byEvent].flatMap(([key, { event, of }]): [string, string][] => {
        const hero =
          (event.kind === "hre" ? hreHeroes.get(event.number) : undefined) ??
          featuredHero(of)
        return hero === undefined ? [] : [[key, hero]]
      })
    )
  }, [offers, hres])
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
  // An event's currency has its featured hero's faction's icon, so an offer's rewards read by its event.
  const formats = useMemo(
    () =>
      new Map(
        [...eventHeroes].flatMap(([key, hero]) => {
          const faction = charactersById?.get(hero)?.faction
          if (faction === undefined) return []
          const own: OfferRewardFormat = {
            ...format,
            reward: (type, count) => {
              const iconUrl = featuredCurrencyIcon(type, faction)
              const display = format.reward(type, count)
              return iconUrl === undefined ? display : { ...display, iconUrl }
            },
          }
          return [[key, own] as const]
        })
      ),
    [eventHeroes, charactersById, format]
  )
  /** The reward labels and icons of one offer. */
  const formatOf = useCallback(
    (offer: LibraryOffer): OfferRewardFormat => {
      const event = offerEvent(offer)
      return (event && formats.get(offerEventKey(event))) ?? format
    },
    [formats, format]
  )
  /** The unit an event is about (a pass's, Quest's or release's hero), if any. */
  const eventHero = useCallback(
    (event: OfferEvent) => eventHeroes.get(offerEventKey(event)),
    [eventHeroes]
  )
  const unitIcon = useCallback(
    (unit: UnitId) =>
      charactersById?.has(unit) ? characterIcon(unit) : mowIcon(unit),
    [charactersById]
  )
  /** The unit's Library page. */
  const unitPath = useCallback(
    (unit: string) =>
      charactersById?.has(unit as UnitId)
        ? `/library/characters/${unit}`
        : `/library/machines-of-war/${unit}`,
    [charactersById]
  )
  // An event's own art: its hero's portrait, a home screen event's medallion, or its kind's icon.
  const eventArt = useCallback(
    (event: OfferEvent): { src: string | undefined; portrait: boolean } => {
      const hero = eventHeroes.get(offerEventKey(event))
      if (hero !== undefined)
        return { src: unitIcon(hero as UnitId), portrait: true }
      const [hse] = event.kind === "hse" ? hseOccurrences(event.event) : []
      return {
        src:
          (hse
            ? eventIcon(hse.definitionId, "HomeScreenEvent", {
                targetFactionId: hse.factionId,
              })
            : undefined) ?? offerEventKindIcon(event.kind),
        portrait: false,
      }
    },
    [eventHeroes, unitIcon]
  )
  /** The art of an event's chests: the Hero Release Event's own crate, else the game's gold chest. */
  const chestArt = useCallback(
    (event: OfferEvent): string => {
      const hero = eventHeroes.get(offerEventKey(event))
      return event.kind === "hre"
        ? heroReleaseChestIcon(
            hero === undefined ? undefined : charactersById?.get(hero)?.faction
          )
        : legendaryEventResourceIcon("chests")
    },
    [eventHeroes, charactersById]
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
            // The names of one and of the amount, as either can be on the page.
            format.reward(reward.type).label,
            format.reward(reward.type, reward.max).label,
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
    deals,
    categories,
    categoryLabel,
    nameOf,
    searchText,
    formatOf,
    eventName,
    eventHero,
    eventArt,
    chestArt,
    unitName,
    unitPath,
    unitGroups,
    unitIcon,
  }
}
