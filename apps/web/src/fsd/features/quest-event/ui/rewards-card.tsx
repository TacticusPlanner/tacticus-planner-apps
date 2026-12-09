import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import {
  abilityBadgeIcon,
  chestIcon,
  goldIcon,
  heroStarIcon,
  orbIcon,
  raidTicketIcon,
  shardIcon,
  xpBookIcon,
} from "@workspace/game-catalog"
import type { QuestCrateStorageModel } from "@workspace/game-catalog"
import { isProgression } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { EntityIcon, HintTrigger, progressionText } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type {
  QuestCrateView,
  QuestRewardsLeft,
  QuestShards,
  ShardMeaning,
} from "../model/quest-rewards"

type CrateReward = QuestCrateStorageModel["rewards"][number]

/** The unopened crates the track shows before "Show all"; the next one leads. */
const CRATES_SHOWN = 3

function rewardIcon(reward: CrateReward, alliance: string | null) {
  const rarity = reward.rarity ?? "Common"
  switch (reward.type) {
    case "Coins":
      return goldIcon()
    case "RaidTicket":
      return raidTicketIcon()
    case "XpBook":
      return xpBookIcon(rarity)
    case "AbilityBadge":
      return alliance ? abilityBadgeIcon(rarity, alliance) : undefined
    case "AscensionOrb":
      return orbIcon(rarity)
  }
}

/** A crate's rewards as game icons with amounts; each is a hint naming the reward (tap on touch). */
export function CrateRewards({
  rewards,
  alliance,
}: {
  rewards: readonly CrateReward[]
  alliance: string | null
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  const rarity = (value: string | null | undefined) =>
    value ? t(`progression:rarities.${value as Rarity}`) : ""
  return (
    <ul className="flex flex-wrap gap-x-2.5 gap-y-1">
      {rewards.map((reward, index) => {
        const name =
          reward.type === "AbilityBadge" && reward.maxRarity
            ? t("quest:rewards.reward.AbilityBadgeRange", {
                rarity: rarity(reward.rarity),
                maxRarity: rarity(reward.maxRarity),
              })
            : t(`quest:rewards.reward.${reward.type}`, {
                rarity: rarity(reward.rarity),
              })
        const amount =
          reward.min === reward.max
            ? t("quest:rewards.amount", { amount: number.format(reward.min) })
            : t("quest:rewards.amountRange", {
                min: number.format(reward.min),
                max: number.format(reward.max),
              })
        return (
          <li
            className="inline-flex text-sm"
            data-testid="quest-crate-reward"
            key={`${reward.type}-${index}`}
          >
            <HintTrigger
              className="items-center gap-0.5"
              label={t("quest:rewards.rewardLabel", { name, amount })}
              touchTarget
            >
              <EntityIcon
                size="icon"
                alt=""
                className="object-contain"
                src={rewardIcon(reward, alliance)}
              />
              <span className="text-muted-foreground tabular-nums">
                {amount}
              </span>
            </HintTrigger>
          </li>
        )
      })}
    </ul>
  )
}

/** The one-time rewards still to earn, as game icons with counts: shown even while collapsed. */
function RewardsLeftStrip({
  left,
  hero,
  alliance,
}: {
  left: QuestRewardsLeft<CrateReward>
  hero: string
  alliance: string | null
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  if (left.medals === 0 && left.crates === 0) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="quest-rewards-left"
      >
        {t("rewards.left.none")}
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2" data-testid="quest-rewards-left">
      <p className="text-sm font-medium text-muted-foreground">
        {t("rewards.left.title")}
      </p>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold tabular-nums">
        <li className="inline-flex">
          <HintTrigger
            className="items-center gap-1"
            label={t("rewards.left.medalsCount", {
              count: left.medals,
              formatted: number.format(left.medals),
            })}
            touchTarget
          >
            <EntityIcon size="icon" alt="" src={heroStarIcon()} />
            <span data-testid="quest-left-medals">
              {number.format(left.medals)}
            </span>
          </HintTrigger>
        </li>
        <li className="inline-flex">
          <HintTrigger
            className="items-center gap-1"
            label={t("rewards.left.shardsCount", {
              hero,
              count: left.shards,
              formatted: number.format(left.shards),
            })}
            touchTarget
          >
            <EntityIcon size="icon" alt="" src={shardIcon("Regular")} />
            <span data-testid="quest-left-shards">
              {number.format(left.shards)}
            </span>
          </HintTrigger>
        </li>
        <li className="inline-flex items-center gap-1">
          <EntityIcon size="icon" alt="" src={chestIcon("wood")} />
          <span data-testid="quest-left-crates">
            {t("rewards.left.crates", { count: left.crates })}
          </span>
        </li>
      </ul>
      {left.rewards.length > 0 ? (
        <CrateRewards alliance={alliance} rewards={left.rewards} />
      ) : null}
    </div>
  )
}

function ShardsMeaningLine({
  meaning,
  hero,
}: {
  meaning: ShardMeaning
  hero: string
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  if (meaning.kind === "unknown") {
    return (
      <p className="text-sm text-muted-foreground">
        {t("quest:rewards.shardsOnly", { hero })}
      </p>
    )
  }
  if (meaning.kind === "unlock") {
    return (
      <div className="space-y-0.5 text-sm" data-testid="quest-shards-meaning">
        <p className="font-medium">
          {meaning.spare > 0
            ? t("quest:rewards.unlocks", {
                hero,
                spare: number.format(meaning.spare),
              })
            : meaning.spare === 0
              ? t("quest:rewards.unlocksExact", { hero })
              : t("quest:rewards.short", {
                  hero,
                  short: number.format(-meaning.spare),
                })}
        </p>
        {meaning.reachedSoFar ? (
          <p className="text-muted-foreground">
            {t("quest:rewards.unlockedSoFar")}
          </p>
        ) : null}
      </div>
    )
  }
  const last = meaning.steps.at(-1)
  const lastLabel = last && isProgression(last) ? progressionText(t, last) : ""
  return (
    <div className="space-y-0.5 text-sm" data-testid="quest-shards-meaning">
      <p className="font-medium">
        {last
          ? t("quest:rewards.ascend", {
              count: meaning.steps.length,
              last: lastLabel,
            })
          : t("quest:rewards.ascendNone")}
      </p>
      {last ? (
        <p className="text-muted-foreground">
          {t("quest:rewards.ascendSoFar", { count: meaning.reachedSoFar })}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {t("quest:rewards.orbsNote")}
      </p>
    </div>
  )
}

/**
 * What the quest pays (spec: quest-event-rewards): the crate track against the score (the next three
 * unopened crates, the next highlighted with the points it needs; "Show all" lists every crate with
 * the opened ones marked), each reward as its game icon and amount (the name on hover and for screen
 * readers), the featured hero's shards from medals with
 * the Quest Bundle toggle, what they mean for the hero, and the goal action. A strip of what is still
 * to earn (medals, shards, crates and their summed contents) stays visible even when the card is
 * collapsed. On mobile the card is a disclosure, collapsed by default. `crates` null shows the crate error with Retry only.
 */
export function RewardsCard({
  crates,
  retryCrates,
  alliance,
  hero,
  shards,
  meaning,
  bundle,
  onBundleChange,
  goalAction,
  isMobile,
  open,
  onOpenChange,
  projectedShards = null,
  left = null,
}: {
  crates: QuestCrateView<QuestCrateStorageModel>[] | null
  retryCrates: () => void
  alliance: string | null
  hero: string
  shards: QuestShards
  meaning: ShardMeaning
  bundle: boolean
  /** Null when the bundle cannot be changed (a preview or a browsed quest). */
  onBundleChange: ((bundle: boolean) => void) | null
  goalAction: ReactNode
  isMobile: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Shards from the projected medals (an estimate), or null without a projection. */
  projectedShards?: number | null
  /** The one-time rewards still to earn; null hides the strip (a browsed quest). */
  left?: QuestRewardsLeft<CrateReward> | null
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const [allCrates, setAllCrates] = useState(false)
  const shownCrates = crates
    ? allCrates
      ? crates
      : crates.filter((view) => !view.opened).slice(0, CRATES_SHOWN)
    : []
  const body = (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2" data-testid="quest-rewards-shards">
        <h4 className="text-sm font-semibold">
          {t("rewards.shardsTitle", { hero })}
        </h4>
        <p className="text-sm tabular-nums" data-testid="quest-shards-line">
          {t("rewards.shards", {
            earned: number.format(shards.earned),
            max: number.format(shards.max),
            reachable: number.format(shards.reachable),
          })}
        </p>
        {projectedShards === null ? null : (
          <p
            className="text-sm text-muted-foreground tabular-nums"
            data-testid="quest-shards-projected"
          >
            {t("estimate.projectedShards", {
              shards: number.format(projectedShards),
            })}
          </p>
        )}
        <div className="flex items-center gap-2">
          <Switch
            checked={bundle}
            disabled={onBundleChange === null}
            id="quest-bundle"
            onCheckedChange={(checked) => onBundleChange?.(checked)}
          />
          <Label className="text-sm font-normal" htmlFor="quest-bundle">
            {t("rewards.bundle")}
          </Label>
        </div>
        <ShardsMeaningLine hero={hero} meaning={meaning} />
        <div>{goalAction}</div>
      </div>
      {crates === null ? (
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="quest-crates-error"
        >
          <p className="text-sm text-destructive">{t("rewards.cratesError")}</p>
          <Button onClick={retryCrates} size="sm" variant="outline">
            {t("status.retry")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <ol className="flex flex-col gap-1.5" data-testid="quest-crate-track">
            {shownCrates.map(({ crate, opened, next, pointsToGo }) => (
              <li
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-2 py-1.5",
                  next && "border-primary bg-muted",
                  opened && "opacity-80"
                )}
                data-next={next ? "true" : undefined}
                data-opened={opened ? "true" : undefined}
                data-testid="quest-crate"
                key={crate.number}
              >
                <p className="flex flex-wrap items-center gap-x-2 text-sm">
                  <span className="font-semibold">
                    {t("rewards.crate", { number: crate.number })}
                  </span>
                  {next ? null : (
                    <span className="text-muted-foreground tabular-nums">
                      {t("rewards.cratePoints", {
                        points: number.format(crate.points),
                      })}
                    </span>
                  )}
                  {opened ? (
                    <span className="inline-flex items-center gap-0.5 text-success-foreground">
                      <CheckIcon aria-hidden className="size-icon" />
                      {t("rewards.opened")}
                    </span>
                  ) : next ? (
                    <span
                      className="font-medium"
                      data-testid="quest-crate-to-go"
                    >
                      {t("rewards.pointsToGo", {
                        points: number.format(pointsToGo),
                      })}
                    </span>
                  ) : null}
                </p>
                <CrateRewards alliance={alliance} rewards={crate.rewards} />
              </li>
            ))}
          </ol>
          {shownCrates.length < crates.length || allCrates ? (
            <Button
              className="self-start"
              data-testid="quest-crates-toggle"
              onClick={() => setAllCrates(!allCrates)}
              size="sm"
              variant="ghost"
            >
              {allCrates
                ? t("rewards.showFewerCrates")
                : t("rewards.showAllCrates", { count: crates.length })}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
  return (
    <section
      aria-labelledby="quest-rewards-title"
      className="flex min-w-0 flex-col gap-3 rounded-xl border p-4"
      data-testid="quest-rewards"
    >
      {isMobile ? (
        <h3 id="quest-rewards-title">
          <Pressable
            aria-controls="quest-rewards-body"
            aria-expanded={open}
            className="flex min-h-11 w-full items-center justify-between font-semibold"
            data-testid="quest-rewards-toggle"
            onClick={() => onOpenChange(!open)}
          >
            {t("rewards.toggle")}
            <ChevronDownIcon
              aria-hidden
              className={cn(
                "size-icon-sm transition-transform",
                open && "rotate-180"
              )}
            />
          </Pressable>
        </h3>
      ) : (
        <h3 className="font-semibold" id="quest-rewards-title">
          {t("rewards.title")}
        </h3>
      )}
      {left ? (
        <RewardsLeftStrip alliance={alliance} hero={hero} left={left} />
      ) : null}
      <div hidden={isMobile && !open} id="quest-rewards-body">
        {!isMobile || open ? body : null}
      </div>
    </section>
  )
}
