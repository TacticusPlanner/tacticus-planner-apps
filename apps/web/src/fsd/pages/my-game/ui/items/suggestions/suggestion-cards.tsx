import { useTranslation } from "react-i18next"
import { ArrowRight, Link2, Lock } from "lucide-react"
import { equipmentSlotIcon } from "@workspace/game-catalog"
import type { EquipmentStorageModel } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"

import { numberFormat } from "@/shared/lib"
import { UnitPortrait } from "@/entities/unit"
import {
  ItemIcon,
  isPercentStat,
  itemStatDeltas,
  itemStatsAt,
} from "@/shared/equipment"
import { TACTICUS_WIKI_URLS } from "@/shared/config"
import {
  CountBadge,
  EntityIcon,
  InfoPopover,
  HintTrigger,
  ListDivider,
  TruncatedText,
} from "@/shared/ui"

import type {
  CharacterSuggestions,
  ItemCopy,
  Suggestion,
  SuggestionReason,
  UnwornRelic,
} from "../../../model/items/suggestions"
import { portraitSrc } from "../portrait-src"

type Item = EquipmentStorageModel

/** What the cards need to name and draw things. */
export type SuggestionsContext = {
  itemOf: (id: string) => Item | undefined
  itemName: (item: Item) => string
  slotName: (type: string) => string
  unitName: (id: string) => string
  rarityOf: (id: string) => Rarity | undefined
}

/** One character and what to equip, slot by slot. */
export function SuggestionCard({
  entry,
  context,
}: {
  entry: CharacterSuggestions
  context: SuggestionsContext
}) {
  return (
    <article
      className="flex flex-col gap-3 rounded-lg border bg-card p-3"
      data-character-id={entry.characterId}
      data-testid="item-suggestion-character"
    >
      <header className="flex items-center gap-3">
        <UnitPortrait
          rarity={entry.rarity}
          size="portrait-sm"
          src={portraitSrc(entry.characterId)}
        />
        <h3 className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <TruncatedText>{context.unitName(entry.characterId)}</TruncatedText>
          <CountBadge count={entry.suggestions.length} />
        </h3>
      </header>
      <ul className="flex flex-col gap-3 border-t pt-3">
        {entry.suggestions.map((suggestion) => (
          <SuggestionRow
            characterId={entry.characterId}
            context={context}
            key={suggestion.slotIndex}
            suggestion={suggestion}
          />
        ))}
      </ul>
    </article>
  )
}

function useReasonText() {
  const { t, i18n } = useTranslation(["myItems", "progression"])
  const rarity = (value: Rarity) =>
    t(`progression:rarities.${value}`, { defaultValue: value })
  const percent = (value: number) =>
    numberFormat(i18n.language, {
      maximumFractionDigits: 1,
    }).format(value)
  return (reason: SuggestionReason): string => {
    switch (reason.kind) {
      case "empty": {
        return t("suggestions.reasons.empty")
      }
      case "rarity": {
        return t("suggestions.reasons.rarity", {
          from: rarity(reason.from),
          to: rarity(reason.to),
        })
      }
      case "level": {
        return t("suggestions.reasons.level", reason)
      }
      case "chance": {
        return t("suggestions.reasons.chance", {
          from: percent(reason.from),
          to: percent(reason.to),
        })
      }
      case "power": {
        return t("suggestions.reasons.power")
      }
      case "stat": {
        return t(`suggestions.reasons.stat.${reason.stat}`)
      }
    }
  }
}

/** The power a suggestion adds, how its crits per attack change when power ranked it, and the stat a
 *  Defensive pick favoured. */
function useOutlookText() {
  const { t, i18n } = useTranslation("myItems")
  const whole = numberFormat(i18n.language, { maximumFractionDigits: 0 })
  const crits = numberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return (suggestion: Suggestion) => ({
    gain: suggestion.power
      ? t("suggestions.powerGain", {
          gain: whole.format(suggestion.power.to - suggestion.power.from),
        })
      : undefined,
    crits: suggestion.crits
      ? t("suggestions.crits", {
          hits: suggestion.crits.hits,
          from: crits.format(suggestion.crits.from),
          to: crits.format(suggestion.crits.to),
        })
      : undefined,
    lean: suggestion.lean
      ? t(`suggestions.lean.${suggestion.lean.stat}`, {
          share: whole.format(suggestion.lean.above),
        })
      : undefined,
  })
}

/** An item's stats at a level, one per line, for its hint. */
function useStatLines() {
  const { t, i18n } = useTranslation("library")
  const format = numberFormat(i18n.language, { maximumFractionDigits: 1 })
  return (stats: Readonly<Record<string, number>>, signed = false) =>
    Object.entries(stats).map(([stat, value]) => ({
      stat,
      label: t(`characterUnit.glance.itemStats.${stat}`, {
        defaultValue: stat,
      }),
      value: `${signed && value > 0 ? "+" : ""}${format.format(value)}${isPercentStat(stat) ? "%" : ""}`,
    }))
}

/** The item in a slot (now, or suggested) with its name, level, rarity and stats in a hint, or an
 *  empty dashed frame named "Empty slot". */
function SlotItem({
  copy,
  context,
}: {
  copy: ItemCopy | undefined
  context: SuggestionsContext
}) {
  const { t } = useTranslation(["myItems", "progression"])
  const statLines = useStatLines()
  const item = copy ? context.itemOf(copy.itemId) : undefined
  if (!copy || !item) {
    return (
      <HintTrigger label={t("suggestions.emptySlot")}>
        <span
          aria-hidden="true"
          className="size-icon-2xl shrink-0 rounded-md border-2 border-dashed"
        />
      </HintTrigger>
    )
  }
  const name = context.itemName(item)
  const summary = t("suggestions.itemHint", {
    level: copy.level,
    rarity: t(`progression:rarities.${item.rarity}`, {
      defaultValue: item.rarity,
    }),
  })
  const lines = statLines(itemStatsAt(item, copy.level))
  return (
    <HintTrigger
      hint={
        <span className="grid gap-1">
          <span className="font-medium">{name}</span>
          <span>{summary}</span>
          {lines.map((line) => (
            <span className="tabular-nums" key={line.stat}>
              {line.label} {line.value}
            </span>
          ))}
        </span>
      }
      label={`${name}, ${summary}`}
    >
      <ItemIcon item={item} level={copy.level} size="icon-2xl" />
    </HintTrigger>
  )
}

/** How each stat changes with the suggested copy: gains in the success colour, losses in the
 *  destructive one, each with its sign. */
function StatDeltas({
  suggestion,
  current,
  next,
}: {
  suggestion: Suggestion
  current: Item | undefined
  next: Item
}) {
  const statLines = useStatLines()
  const deltas = itemStatDeltas(
    suggestion.current && current
      ? { item: current, level: suggestion.current.level }
      : undefined,
    { item: next, level: suggestion.next.level }
  )
  if (deltas.length === 0) return null
  const lines = statLines(
    Object.fromEntries(deltas.map(({ stat, delta }) => [stat, delta])),
    true
  )
  return (
    <span
      className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm font-medium tabular-nums"
      data-testid="item-suggestion-stats"
    >
      {lines.map((line, index) => (
        <span
          className={
            (deltas[index]?.delta ?? 0) > 0
              ? "text-success-foreground"
              : "text-destructive"
          }
          key={line.stat}
        >
          {line.label} {line.value}
        </span>
      ))}
    </span>
  )
}

/** One slot: what it holds and the spare to put in (named in their hints), how the stats change,
 *  and why it's better. The full "Swap … for …" stays for screen readers. */
function SuggestionRow({
  characterId,
  suggestion,
  context,
}: {
  characterId: string
  suggestion: Suggestion
  context: SuggestionsContext
}) {
  const { t } = useTranslation("myItems")
  const reasonText = useReasonText()
  const outlookText = useOutlookText()
  const next = context.itemOf(suggestion.next.itemId)
  const current = suggestion.current
    ? context.itemOf(suggestion.current.itemId)
    : undefined
  if (!next) return null
  const outlook = outlookText(suggestion)
  const title =
    suggestion.current && current
      ? t("suggestions.swap", {
          current: context.itemName(current),
          currentLevel: suggestion.current.level,
          item: context.itemName(next),
          level: suggestion.next.level,
        })
      : t("suggestions.equip", {
          item: context.itemName(next),
          level: suggestion.next.level,
        })
  return (
    <li className="flex items-center gap-3" data-testid="item-suggestion">
      <span className="flex shrink-0 items-center gap-1">
        <SlotItem context={context} copy={suggestion.current} />
        <ArrowRight
          aria-hidden="true"
          className="size-icon-sm text-muted-foreground"
        />
        <SlotItem context={context} copy={suggestion.next} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="sr-only">{title}</span>
        <StatDeltas current={current} next={next} suggestion={suggestion} />
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <EntityIcon
            alt=""
            size="icon"
            src={equipmentSlotIcon(suggestion.slotType)}
          />
          <span className="min-w-0">
            {t("suggestions.slot", {
              slot: context.slotName(suggestion.slotType),
            })}{" "}
            · {reasonText(suggestion.reason)}
            {outlook.gain ? ` · ${outlook.gain}` : null}
          </span>
        </span>
        {outlook.crits ? (
          <span
            className="text-xs text-muted-foreground tabular-nums"
            data-testid="item-suggestion-crits"
          >
            {outlook.crits}
          </span>
        ) : null}
        {outlook.lean ? (
          <span
            className="text-xs text-muted-foreground tabular-nums"
            data-testid="item-suggestion-lean"
          >
            {outlook.lean}
          </span>
        ) : null}
        {suggestion.binds ? (
          <span
            className="flex items-center gap-1 text-xs text-muted-foreground"
            data-testid="item-suggestion-binds"
          >
            <Link2 aria-hidden="true" className="size-icon-sm" />
            {suggestion.binds.unbinds === undefined
              ? t("suggestions.binds", {
                  name: context.unitName(characterId),
                })
              : t("suggestions.rebinds", {
                  name: context.unitName(characterId),
                  level: suggestion.binds.unbinds,
                })}
            <InfoPopover
              label={t("suggestions.info.bindingLabel")}
              wikiHref={TACTICUS_WIKI_URLS.equipment}
            >
              <p>{t("suggestions.info.binding")}</p>
              <p>{t("suggestions.info.bindingUnknown")}</p>
            </InfoPopover>
          </span>
        ) : null}
        {suggestion.locked ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock aria-hidden="true" className="size-icon-sm" />
            {t("suggestions.locked")}
            <InfoPopover
              data-testid="items-suggestions-locked-info"
              label={t("suggestions.info.lockedLabel")}
              wikiHref={TACTICUS_WIKI_URLS.equipment}
            >
              <p>{t("suggestions.info.locked")}</p>
            </InfoPopover>
          </span>
        ) : null}
      </span>
    </li>
  )
}

/** Spare relics, each with the characters who could wear it and whether they can now. */
export function UnwornRelics({
  relics,
  context,
}: {
  relics: readonly UnwornRelic<Item>[]
  context: SuggestionsContext
}) {
  const { t } = useTranslation("myItems")
  if (relics.length === 0) return null
  return (
    <section className="flex flex-col gap-2" data-testid="items-unworn-relics">
      <ListDivider
        addon={
          <InfoPopover
            data-testid="items-suggestions-relics-info"
            label={t("suggestions.info.relicsLabel")}
            wikiHref={TACTICUS_WIKI_URLS.relics}
          >
            <p>{t("suggestions.info.relics")}</p>
          </InfoPopover>
        }
        aria-label={t("suggestions.relics.title")}
        heading="h2"
        label={
          <span className="flex items-center gap-2">
            {t("suggestions.relics.title")}
            <CountBadge count={relics.length} />
          </span>
        }
      />
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-2">
        {relics.map((relic) => (
          <li
            className="flex flex-col gap-3 rounded-lg border bg-card p-3"
            data-item-id={relic.item.id}
            data-testid="item-unworn-relic"
            key={relic.item.id}
          >
            <span className="flex items-center gap-3">
              <ItemIcon item={relic.item} size="icon-2xl" />
              <span className="flex min-w-0 flex-col gap-1">
                <TruncatedText className="text-sm font-medium" lines={2}>
                  {context.itemName(relic.item)}
                </TruncatedText>
                {relic.copies.map((copy) => (
                  <span
                    className="text-xs text-muted-foreground tabular-nums"
                    key={copy.level}
                  >
                    {t("suggestions.relics.copies", {
                      level: copy.level,
                      count: copy.spare,
                    })}
                  </span>
                ))}
              </span>
            </span>
            <ul className="flex flex-col gap-2 border-t pt-2">
              {relic.wearers.map((wearer) => (
                <li
                  className="flex items-center gap-2 text-sm"
                  key={wearer.characterId}
                >
                  <UnitPortrait
                    greyed={wearer.status === "notOwned"}
                    rarity={context.rarityOf(wearer.characterId)}
                    size="portrait-sm"
                    src={portraitSrc(wearer.characterId)}
                  />
                  <span className="flex min-w-0 flex-col">
                    <TruncatedText>
                      {context.unitName(wearer.characterId)}
                    </TruncatedText>
                    <span
                      className={
                        wearer.status === "ready"
                          ? "text-xs font-medium text-primary"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {t(`suggestions.relics.status.${wearer.status}`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
