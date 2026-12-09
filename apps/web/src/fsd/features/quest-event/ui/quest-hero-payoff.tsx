import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"
import { characterShardIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  CompactProgression,
  EntityIcon,
  HintTrigger,
  progressionText,
} from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { MEDALS_PER_QUEST } from "../model/quest-rewards"
import type { ShardMeaning } from "../model/quest-rewards"

/** What the quest's full shards mean for the hero, with and without the Quest Bundle. */
export type QuestHeroPayoffParts = {
  /** The quest's maximum shards without and with the bundle (17 and 119). */
  plain: { shards: number; meaning: ShardMeaning }
  bundle: { shards: number; meaning: ShardMeaning }
  /** Shards the player holds; null without synced data. */
  held: number | null
}

/** A shard count with the featured hero's own shard icon in place of the word ("17 [shard]"). */
export function HeroShards({
  heroId,
  shards,
  sign = false,
}: {
  heroId: string
  shards: number
  /** "+17": an amount the quest adds. */
  sign?: boolean
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const text = `${sign ? "+" : ""}${number.format(shards)}`
  return (
    <span
      aria-label={t("header.shardsLabel", { count: shards, shards: text })}
      className="inline-flex items-center gap-0.5 tabular-nums"
      role="img"
    >
      <span aria-hidden>{text}</span>
      <EntityIcon
        alt=""
        size="icon"
        src={characterShardIcon(heroId as UnitId)}
      />
    </span>
  )
}

/**
 * Where shards take the featured hero: "unlocks", "N short", the last star step covered as a
 * compact progression, or "no new star"; nothing for an unknown meaning.
 */
export function ShardMeaningResult({
  meaning,
  testId,
}: {
  meaning: ShardMeaning
  testId?: string
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  if (meaning.kind === "unknown") return null
  if (meaning.kind === "unlock") {
    return (
      <span data-testid={testId}>
        {meaning.spare >= 0
          ? t("header.payoff.unlocks")
          : t("header.payoff.short", { short: number.format(-meaning.spare) })}
      </span>
    )
  }
  const last = meaning.steps.at(-1)
  return last ? (
    <CompactProgression data-testid={testId} value={last} />
  ) : (
    <span data-testid={testId}>{t("header.payoff.noStep")}</span>
  )
}

/**
 * The header's payoff row (Quest rework item 3, trimmed in feedback round 2): the most shards the
 * quest pays the featured hero, with and without the Quest Bundle, as "+17 [shard] → …" with the
 * hero's shard icon, and where that takes them: unlocked (or how many short), or the last star step
 * covered as a compact progression. "Quest Bundle" is a link to the bundle's offer card. A hint breaks
 * the numbers down. Without synced data only the shard counts show.
 */
export function QuestHeroPayoff({
  hero,
  heroId,
  plain,
  bundle,
  held,
  onBundle,
}: QuestHeroPayoffParts & {
  hero: string
  heroId: string
  /** Opens (scrolls to) the Quest Bundle offer card; without it the bundle name is plain text. */
  onBundle?: () => void
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  const part = (
    label: ReactNode,
    shards: number,
    meaning: ShardMeaning,
    className?: string,
    trailing?: ReactNode
  ) => {
    const reached =
      meaning.kind === "unknown" ? null : (
        <ShardMeaningResult
          meaning={meaning}
          testId="quest-header-payoff-reach"
        />
      )
    return (
      <span
        className={cn("inline-flex flex-wrap items-center gap-x-1", className)}
      >
        {label}
        <HeroShards heroId={heroId} shards={shards} sign />
        {reached === null ? null : (
          <>
            <span aria-hidden>→</span>
            {reached}
          </>
        )}
        {trailing}
      </span>
    )
  }
  const medals = MEDALS_PER_QUEST
  const cost = plain.meaning.kind === "unlock" ? plain.meaning.cost : null
  const steps =
    bundle.meaning.kind === "ascend"
      ? bundle.meaning.steps.map((step) => progressionText(t, step))
      : []
  const bundleName = t("quest:header.payoff.bundleName")
  const hint = (
    <HintTrigger
      className="text-muted-foreground"
      data-testid="quest-header-payoff-hint"
      hint={
        <span className="flex flex-col gap-1">
          <span>
            {t("quest:header.payoff.hintBase", {
              shards: number.format(plain.shards),
            })}
          </span>
          <span>
            {t("quest:header.payoff.hintBundle", {
              medals: number.format(medals),
              perMedal: number.format((bundle.shards - plain.shards) / medals),
              bonus: number.format(bundle.shards - plain.shards),
            })}
          </span>
          {held === null ? null : (
            <span>
              {t("quest:header.payoff.hintHeld", {
                held: number.format(held),
              })}
            </span>
          )}
          {cost === null ? null : (
            <span>
              {t("quest:header.payoff.hintUnlock", {
                cost: number.format(cost),
              })}
            </span>
          )}
          {steps.length > 0 ? (
            <span>
              {t("quest:header.payoff.hintSteps", {
                steps: steps.join(", "),
              })}
            </span>
          ) : null}
          {bundle.meaning.kind === "ascend" ? (
            <span className="text-muted-foreground">
              {t("quest:rewards.orbsNote")}
            </span>
          ) : null}
        </span>
      }
      label={t("quest:header.payoff.label", { hero })}
      touchTarget
    >
      <InfoIcon aria-hidden className="size-icon-sm" />
    </HintTrigger>
  )
  // `contents`: the parts flow in the header's ownership row ("Owned · 59 · Quest +17 → … · Quest
  // Bundle +119 → …"), one line on desktop. On a phone the bundle part starts its own line, so no dot
  // is left at a line end.
  return (
    <span className="contents" data-testid="quest-header-payoff">
      <span aria-hidden>·</span>
      {part(
        <span>{t("quest:header.payoff.quest")}</span>,
        plain.shards,
        plain.meaning,
        "text-foreground"
      )}
      <span aria-hidden className="max-sm:hidden">
        ·
      </span>
      {part(
        onBundle ? (
          <Button
            className="h-auto p-0"
            onClick={onBundle}
            size="xs"
            variant="link"
          >
            {bundleName}
          </Button>
        ) : (
          <span>{bundleName}</span>
        ),
        bundle.shards,
        bundle.meaning,
        "text-foreground max-sm:basis-full",
        hint
      )}
    </span>
  )
}
