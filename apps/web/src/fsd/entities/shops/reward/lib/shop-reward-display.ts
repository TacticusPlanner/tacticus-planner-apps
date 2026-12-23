import type { TFunction } from "i18next"
import {
  abilityBadgeIcon,
  allianceOrbIcon,
  characterIcon,
  energyIcon,
  equipmentLayeredIcon,
  equipmentPoolIcon,
  equipmentSlotIcon,
  heroShardPoolIcon,
  isResourceGlyph,
  itemPoolIcon,
  xpBookIcon,
  mowIcon,
  resourceGlyphIcon,
  seasonalEventCurrencyIcon,
  upgradeLayeredIcon,
  datamineAssetUrl,
  goldIcon,
  gemIcon,
  raidTicketIcon,
} from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"
import { unitIdSchema } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"
import { required } from "@/shared/lib"

import { shopCurrencyIcon } from "./shop-currency-icon"

// The V2 equivalent of V1's `3-features/shops/rewards` `rewardInfo` / `summarizeSlotItems`: resolves a
// shop reward-type string to a display label + best-effort icon, keyed entirely by id. Shared by the
// Dailies recommendations page and the public Library browsing page. Icons come from
// `@workspace/game-catalog`'s helpers and the app's `public/game_catalog/**` images, ported to cover
// every reward vocabulary the four daily shops use (V1 `reward-icon.ts` + `reward-info.tsx`); anything
// still without a V2 asset falls back to a prettified text label (EntityIcon draws a placeholder for a missing image).

export type ShopRewardKind =
  | "shard"
  | "mythicShard"
  | "upgrade"
  | "forgeBadge"
  | "mowToken"
  | "orb"
  | "abilityBadge"
  | "xpBook"
  | "dust"
  | "equipment"
  | "gold"
  | "other"

export interface ShopRewardDisplay {
  kind: ShopRewardKind
  /** A sprite URL, or a layered icon (an alliance ability badge). */
  iconUrl?: GameIcon
  label: string
  /** The planner has no name for the reward: the label is its id's words. */
  unnamed?: true
}

/**
 * A `TFunction` scoped to the namespaces this helper reads. i18next's `TFunction<Ns>` is nominally
 * branded to the first namespace, so a consumer whose page `t` is scoped differently (e.g. the Library
 * browser, first-ns `library`) binds a second `useTranslation(["shops", "characters", "upgrades"])`
 * just for this call — the same pattern as `features/goal-planning/model/shared/use-goal-catalog.ts`.
 */
type ShopRewardTranslate = TFunction<
  ["shops", "characters", "upgrades", "equipmentItems"]
>

export interface ShopRewardDisplayContext {
  t: ShopRewardTranslate
  /** Catalog unit name maps, for resolving a shard reward's unit label + portrait. */
  charactersById: ReadonlyMap<string, { name: string }>
  mowsById: ReadonlyMap<string, { name: string }>
  /** Catalog equipment/relic map: its English `name` is the fallback for a missing translation; its
   *  rarity and relic flag draw the item's frame. */
  equipmentById: ReadonlyMap<
    string,
    { name: string; rarity?: Rarity; isRelic?: boolean }
  >
  /** Catalog upgrade materials, for the rarity frame and crafted badge; without it an upgrade shows
   *  its background plate only. */
  upgradesById?: ReadonlyMap<string, { rarity?: Rarity; crafted?: boolean }>
  /** How many the label stands beside ("4 Rare ability badges"); singular without it. */
  count?: number
}

const RARITY_SUFFIXES = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
] as const

type RaritySuffix = (typeof RARITY_SUFFIXES)[number]

/** XP-book asset index by rarity (`ui_icon_consumable_xp_book_{0..5}.webp`). */
/** Resources a seasonal offer pays, by reward type: their icon and `shops:reward.*` label. */
const NAMED_RESOURCES: Partial<
  Record<string, { icon: () => string; key: "gems" | "raidTickets" }>
> = {
  gems: { icon: gemIcon, key: "gems" },
  raidTicket: { icon: raidTicketIcon, key: "raidTickets" },
}

/** Shop currencies an offer can pay, named by `shops:currency.*`. */
const SHOP_CURRENCIES = new Set([
  "guildCredits",
  "guildWarCurrency",
  "elderShopCurrency",
  "crusadeCurrency",
])

/** Humanizes a raw reward type for the reward vocabularies with no dedicated label. */
function prettifyRewardType(rewardType: string): string {
  return rewardType
    .replace(/^[a-z]+_/, "")
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]/g, " ")
    .replaceAll(/\b\d+\b/g, "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (character) => character.toUpperCase())
}

function trailingRarity(rewardType: string): RaritySuffix | undefined {
  return RARITY_SUFFIXES.find((rarity) => rewardType.endsWith(rarity))
}

function unitPortrait(
  unitId: string,
  ctx: ShopRewardDisplayContext
): string | undefined {
  const parsed = unitIdSchema.safeParse(unitId)
  if (!parsed.success) return undefined
  return ctx.mowsById.has(unitId) && !ctx.charactersById.has(unitId)
    ? mowIcon(parsed.data)
    : characterIcon(parsed.data)
}

function unitName(unitId: string, ctx: ShopRewardDisplayContext): string {
  if (ctx.charactersById.has(unitId)) {
    return ctx.t(`characters:${unitId}`, {
      defaultValue: ctx.charactersById.get(unitId)?.name ?? unitId,
    })
  }
  return ctx.mowsById.get(unitId)?.name ?? unitId
}

export function shopRewardDisplay(
  rewardType: string,
  unitId: string | undefined,
  ctx: ShopRewardDisplayContext
): ShopRewardDisplay {
  const { t, count } = ctx

  if (rewardType.startsWith("mythicShards_")) {
    const id = unitId ?? rewardType.slice("mythicShards_".length)
    return {
      kind: "mythicShard",
      iconUrl: unitPortrait(id, ctx),
      label: t("shops:reward.mythicShards", { unit: unitName(id, ctx) }),
    }
  }
  if (rewardType.startsWith("shards_")) {
    const id = unitId ?? rewardType.slice("shards_".length)
    return {
      kind: "shard",
      iconUrl: unitPortrait(id, ctx),
      label: t("shops:reward.shards", { unit: unitName(id, ctx) }),
    }
  }

  if (rewardType === "gold") {
    return {
      kind: "gold",
      iconUrl: goldIcon(),
      label: t("shops:reward.gold"),
    }
  }
  if (rewardType === "dust") {
    return {
      kind: "dust",
      iconUrl: datamineAssetUrl(`atlases/ui_icon_resource_salvage.webp`),
      label: t("shops:reward.dust"),
    }
  }
  if (rewardType === "mythicDust") {
    return {
      kind: "dust",
      iconUrl: datamineAssetUrl(`atlases/ui_icon_resource_mythic_salvage.webp`),
      label: t("shops:reward.mythicDust"),
    }
  }
  if (rewardType === "expeditionSpeedUp") {
    return {
      kind: "other",
      iconUrl: datamineAssetUrl(`fonts/Resource_ExpeditionSpeedUp.webp`),
      label: t("shops:reward.expeditionSpeedUp"),
    }
  }

  const xpRarity = /^xp(Common|Uncommon|Rare|Epic|Legendary|Mythic)$/.exec(
    rewardType
  )?.[1] as RaritySuffix | undefined
  if (xpRarity) {
    return {
      kind: "xpBook",
      iconUrl: xpBookIcon(xpRarity),
      label: t("shops:reward.xpBook", { count, rarity: xpRarity }),
    }
  }

  // A random upgrade of one rarity (upgradesMythic): the game's drop-table icon for it.
  const upgradePool =
    /^upgrades(Common|Uncommon|Rare|Epic|Legendary|Mythic)$/.exec(
      rewardType
    )?.[1] as RaritySuffix | undefined
  if (upgradePool) {
    return {
      kind: "upgrade",
      iconUrl: datamineAssetUrl(
        `droptables/ui_icon_droptable_upgrade_${upgradePool.toLowerCase()}.webp`
      ),
      label: t("shops:reward.upgradePool", { count, rarity: upgradePool }),
    }
  }

  // A shop currency paid as a reward (Rogue Trader currency, Guild Credits): the shop's currency art.
  const currencyIcon = SHOP_CURRENCIES.has(rewardType)
    ? shopCurrencyIcon(rewardType)
    : undefined
  if (currencyIcon) {
    return {
      kind: "other",
      iconUrl: currencyIcon,
      label: t(`shops:currency.${rewardType}` as never),
    }
  }

  if (rewardType.startsWith("upg")) {
    return {
      kind: "upgrade",
      iconUrl: upgradeLayeredIcon(rewardType as never, {
        rarity: ctx.upgradesById?.get(rewardType)?.rarity,
        crafted: ctx.upgradesById?.get(rewardType)?.crafted,
      }),
      label: t(`upgrades:${rewardType}`, {
        defaultValue: prettifyRewardType(rewardType),
      }),
    }
  }

  if (rewardType.startsWith("itemAscensionResource_")) {
    const rarity = trailingRarity(rewardType)
    return {
      kind: "forgeBadge",
      iconUrl: rarity
        ? datamineAssetUrl(
            `atlases/ui_forge_badges_${rarity.toLowerCase()}.webp`
          )
        : datamineAssetUrl(`atlases/ui_icon_ForgeBadge.webp`),
      label: t("shops:reward.forgeBadge", {
        count,
        rarity: rarity ?? prettifyRewardType(rewardType),
      }),
    }
  }

  if (rewardType.startsWith("draft_abilityTokens")) {
    const rarity = trailingRarity(rewardType)
    return {
      kind: "abilityBadge",
      iconUrl: rarity
        ? datamineAssetUrl(
            `droptables/ui_icon_droptable_draft_abilityTokens${rarity}.webp`
          )
        : undefined,
      label: t("shops:reward.abilityBadge", {
        count,
        rarity: rarity ?? prettifyRewardType(rewardType),
      }),
    }
  }

  if (rewardType.startsWith("draft_ascensionOrbs")) {
    const rarity = trailingRarity(rewardType)
    // V1 has dedicated draft-orb art for Uncommon..Mythic; Common (rare in data) falls back to the
    // rarity-tinted hero-orb icon.
    return {
      kind: "orb",
      iconUrl:
        rarity && rarity !== "Common"
          ? datamineAssetUrl(
              `droptables/ui_icon_droptable_draft_ascensionOrbs${rarity}.webp`
            )
          : rarity
            ? datamineAssetUrl(
                `atlases/ui_hero_ascension_orbs_${rarity.toLowerCase()}.webp`
              )
            : undefined,
      label: t("shops:reward.orb", {
        count,
        rarity: rarity ?? prettifyRewardType(rewardType),
      }),
    }
  }

  // An alliance's MoW upgrade tokens (machinesOfWarToken_Chaos), as the game's alliance token art.
  const mowTokenAlliance = /^machinesOfWarToken_(Chaos|Imperial|Xenos)$/.exec(
    rewardType
  )?.[1]
  if (mowTokenAlliance) {
    return {
      kind: "mowToken",
      iconUrl: datamineAssetUrl(
        `atlases/ui_machines_of_war_tokens_${mowTokenAlliance.toLowerCase()}.webp`
      ),
      label: t("shops:reward.mowToken", {
        count,
        alliance: t(`shops:reward.alliance.${mowTokenAlliance}`, {
          defaultValue: mowTokenAlliance,
        }),
      }),
    }
  }
  if (rewardType === "machinesOfWarAmmo") {
    return {
      kind: "mowToken",
      iconUrl: datamineAssetUrl(
        "atlases/ui_icon_resource_machines_of_war_ammo_small.webp"
      ),
      label: t("shops:reward.mowAmmo"),
    }
  }
  if (
    rewardType === "draft_machinesOfWarTokens" ||
    rewardType.startsWith("mowComponent_")
  ) {
    return {
      kind: "mowToken",
      iconUrl: datamineAssetUrl(
        `droptables/ui_icon_droptable_draft_machinesOfWarToken.webp`
      ),
      label: t("shops:reward.mowToken", {
        count,
        alliance: rewardType.startsWith("mowComponent_")
          ? prettifyRewardType(rewardType)
          : t("shops:reward.generic", { name: "MoW" }),
      }),
    }
  }

  // Generic equipment reward pools: items{Rarity}_{SlotType} (e.g. itemsLegendary_I_Block).
  const pool = /^items(Common|Uncommon|Rare|Epic|Legendary|Mythic)_(.+)$/.exec(
    rewardType
  )
  if (pool) {
    const rarity = pool[1] as RaritySuffix
    const slotType = required(pool[2], "the pool's slot type")
    return {
      kind: "equipment",
      iconUrl:
        equipmentPoolIcon(rarity, slotType) ?? equipmentSlotIcon(slotType),
      label: t("shops:reward.equipmentPool", {
        count,
        rarity,
        type: prettifyRewardType(slotType),
      }),
    }
  }

  // Specific equipment pieces / relics: I_* or R_* (ids match the equipment asset filename directly).
  if (rewardType.startsWith("I_") || rewardType.startsWith("R_")) {
    return {
      kind: "equipment",
      iconUrl: equipmentLayeredIcon(rewardType as never, {
        rarity: ctx.equipmentById.get(rewardType)?.rarity,
        isRelic: ctx.equipmentById.get(rewardType)?.isRelic,
      }),
      label: t("shops:reward.generic", {
        name: t(`equipmentItems:${rewardType}`, {
          defaultValue:
            ctx.equipmentById.get(rewardType)?.name ??
            prettifyRewardType(rewardType),
        }),
      }),
    }
  }

  // Event-ladder loot: random items, badges, orbs and shards of an alliance or faction, and the
  // seasonal, crusade and summoning resources. Labels reuse the shop vocabulary.
  const alliancePool = new RegExp(
    `^items(Imperial|Chaos|Xenos)(${RARITY_SUFFIXES.join("|")})$`
  ).exec(rewardType)
  if (alliancePool) {
    const alliance = required(alliancePool[1], "the pool's alliance")
    const rarity = alliancePool[2] as RaritySuffix
    return {
      kind: "equipment",
      iconUrl: itemPoolIcon(rarity),
      label: t("shops:reward.equipmentPool", { count, rarity, type: alliance }),
    }
  }

  const allianceResource = new RegExp(
    `^(abilityToken|heroAscensionOrb)(${RARITY_SUFFIXES.join("|")})_(\\w+)$`
  ).exec(rewardType)
  if (allianceResource) {
    const resource = allianceResource[1]
    const rarity = allianceResource[2] as RaritySuffix
    const alliance = required(allianceResource[3], "the resource's alliance")
    const qualified = `${alliance} ${rarity}`
    return resource === "abilityToken"
      ? {
          kind: "abilityBadge",
          iconUrl: abilityBadgeIcon(rarity, alliance),
          label: t("shops:reward.abilityBadge", { count, rarity: qualified }),
        }
      : {
          kind: "orb",
          iconUrl: allianceOrbIcon(rarity, alliance),
          label: t("shops:reward.orb", { count, rarity: qualified }),
        }
  }

  if (/^Shards[A-Z]/.test(rewardType)) {
    const group = rewardType.slice("Shards".length)
    return {
      kind: "shard",
      iconUrl: heroShardPoolIcon(group),
      label: t("shops:reward.shards", { unit: prettifyRewardType(group) }),
    }
  }

  if (rewardType.startsWith("seasonalEventCurrency")) {
    return {
      kind: "other",
      iconUrl: seasonalEventCurrencyIcon(rewardType),
      label: t("shops:reward.seasonalEventCurrency"),
    }
  }

  if (rewardType === "stamina") {
    return {
      kind: "other",
      iconUrl: energyIcon(),
      label: t("shops:reward.energy"),
    }
  }

  const resource = NAMED_RESOURCES[rewardType]
  if (resource) {
    return {
      kind: "other",
      iconUrl: resource.icon(),
      label: t(`shops:reward.${resource.key}`),
    }
  }

  if (rewardType.startsWith("eventSummoningToken")) {
    return {
      kind: "other",
      iconUrl: resourceGlyphIcon("summoningToken"),
      label: t("shops:reward.generic", {
        name: prettifyRewardType(rewardType),
      }),
    }
  }

  if (isResourceGlyph(rewardType)) {
    return {
      kind: "other",
      iconUrl: resourceGlyphIcon(rewardType),
      label: t("shops:reward.generic", {
        name: prettifyRewardType(rewardType),
      }),
      unnamed: true,
    }
  }

  // dust variants already handled; anything else (unknown drafts, event tokens) → prettified text only.
  return {
    kind: "other",
    label: t("shops:reward.generic", { name: prettifyRewardType(rewardType) }),
    unnamed: true,
  }
}
