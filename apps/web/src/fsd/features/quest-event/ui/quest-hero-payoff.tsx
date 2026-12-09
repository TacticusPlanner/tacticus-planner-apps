import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"

import { HintTrigger, progressionText } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { ShardMeaning } from "../model/quest-rewards"

/** What the quest's full shards mean for the hero, with and without the Quest Bundle. */
export type QuestHeroPayoffParts = {
  /** The quest's maximum shards without and with the bundle (17 and 119). */
  plain: { shards: number; meaning: ShardMeaning }
  bundle: { shards: number; meaning: ShardMeaning }
  /** Shards the player holds; null without synced data. */
  held: number | null
}

/**
 * The header's payoff row (Quest rework, item 3): the most shards the quest pays the featured hero,
 * with and without the Quest Bundle, and where that takes them: unlocked (or how many short), or
 * the last star step covered. A hint breaks the numbers down. Without synced data only the shard
 * counts show.
 */
export function QuestHeroPayoff({
  hero,
  plain,
  bundle,
  held,
}: QuestHeroPayoffParts & { hero: string }) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  const result = (meaning: ShardMeaning) => {
    if (meaning.kind === "unknown") return null
    if (meaning.kind === "unlock") {
      return meaning.spare >= 0
        ? t("quest:header.payoff.unlocks")
        : t("quest:header.payoff.short", {
            short: number.format(-meaning.spare),
          })
    }
    const last = meaning.steps.at(-1)
    return last
      ? t("quest:header.payoff.reaches", { last: progressionText(t, last) })
      : t("quest:header.payoff.noStep")
  }
  const part = (text: string, meaning: ShardMeaning) => {
    const reached = result(meaning)
    return reached ? `${text} → ${reached}` : text
  }
  const medals = (bundle.shards - plain.shards) / 2
  const cost = plain.meaning.kind === "unlock" ? plain.meaning.cost : null
  const steps =
    bundle.meaning.kind === "ascend"
      ? bundle.meaning.steps.map((step) => progressionText(t, step))
      : []
  return (
    <p
      className="flex flex-wrap items-center gap-x-1.5 text-sm"
      data-testid="quest-header-payoff"
    >
      <span>
        {part(
          t("quest:header.payoff.line", {
            shards: number.format(plain.shards),
          }),
          plain.meaning
        )}
        <span className="text-muted-foreground">
          {" · "}
          {part(
            t("quest:header.payoff.bundle", {
              shards: number.format(bundle.shards),
            }),
            bundle.meaning
          )}
        </span>
      </span>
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
    </p>
  )
}
