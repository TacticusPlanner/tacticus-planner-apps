import {
  datamineAssetUrl,
  gameMenuIcon,
  gameModeTokenIcon,
  gemIcon,
  goldIcon,
  energyIcon,
  eventCurrencyIcon,
  heroReleaseCurrencyIcon,
  heroReleaseEventResourceIcon,
  legendaryEventResourceIcon,
} from "@workspace/game-catalog"

/** The game's icons for rewards only offers pay, by what the reward's id starts with. */
const ICONS: readonly (readonly [RegExp, string])[] = [
  // Until the event says which one (see `featuredCurrencyIcon`).
  [/^(?:hre|legendaryEvent)Currency$/, eventCurrencyIcon()],
  [/^stamina_leg$/, legendaryEventResourceIcon("tokens")],
  [/^stamina_pvp$/, gameModeTokenIcon("arena")],
  [/^legendaryEventShards$/, legendaryEventResourceIcon("shards")],
  [/^hreShards$/, heroReleaseEventResourceIcon("shards")],
  [
    /^loyaltyCurrency$/,
    datamineAssetUrl("atlases/ui_icon_resource_loyalty_currency.webp"),
  ],
  [/^tieredRewardPoints_/, gameMenuIcon("homeScreenEvent")],
  [/^goldRewardForDailyAdWatch$|^sharedInSocial_gold$/, goldIcon()],
  [/^sharedInSocial_gems$/, gemIcon()],
  [/^sharedInSocial_stamina$/, energyIcon()],
]

/**
 * The currency of a Hero Release or Legendary Event featuring a hero of `faction` (Oaths, Dark
 * Blessings…); undefined for any other reward, or a currency the game ships no icon for.
 */
export const featuredCurrencyIcon = (type: string, faction: string) =>
  /^(?:hre|legendaryEvent)Currency$/.test(type)
    ? heroReleaseCurrencyIcon(faction)
    : undefined

/** The icon of a reward the shared reward display has none for, if the game has one. */
export function offerRewardIcon(type: string): string | undefined {
  const chest = /^shopChest([A-Z][a-z]+)$/.exec(type)?.[1]
  return chest === undefined
    ? ICONS.find(([pattern]) => pattern.test(type))?.[1]
    : datamineAssetUrl(`chests/ui_icon_chest_${chest.toLowerCase()}.webp`)
}
