import { useTranslation } from "react-i18next"
import { traitIcon } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Pressable } from "@workspace/ui/components/pressable"

import { useNpcTraitText } from "@/entities/npc"
import { AbilityText, rulesTextPending } from "@/shared/ability-text"
import { EntityIcon } from "@/shared/ui"

import { RulesTextNote } from "@/widgets/ability-panel"

/** Focuses the popover itself: the first focusable element is a term in the rules text, and focus
 *  opens its description over the trait's own. */
function focusPopover(event: Event) {
  event.preventDefault()
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
}

/**
 * Trait chips: icon + localized name, always visible — an icon-only chip is unreadable on touch.
 *
 * A trait with rules text opens it in a popover anchored to the chip. The traits row is a wrapping
 * tag cloud, so expanding a chip in place would reflow every chip after it; a popover leaves the row
 * untouched, and unlike the previous hover tooltip it works on touch. Trait values are global
 * constants rather than per-level tables, so the text does not change with the selected level.
 */
function TraitChip({
  trait,
  rarity,
}: {
  trait: string
  rarity: Rarity | undefined
}) {
  const { t } = useTranslation(["library", "traits"])
  const rules = useNpcTraitText()
  const label = t(`traits:${trait}`, { defaultValue: trait })
  const text = rules.text(trait)
  const pending = !text && rulesTextPending(rules)

  const chipClass =
    "flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1.5 text-sm"
  const chip = (
    <>
      <EntityIcon size="icon" src={traitIcon(trait)} alt="" />
      <span>{label}</span>
    </>
  )

  if (!text && !pending) {
    return (
      <li className={chipClass} data-testid={`npc-trait-${trait}`}>
        {chip}
      </li>
    )
  }

  return (
    <li data-testid={`npc-trait-${trait}`}>
      <Popover>
        <PopoverTrigger asChild>
          <Pressable aria-label={label} className={chipClass}>
            {chip}
          </Pressable>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-72"
          onOpenAutoFocus={focusPopover}
        >
          <p className="mb-1 text-sm font-medium">{label}</p>
          {text ? (
            <AbilityText
              text={text.description}
              level={1}
              variables={text.variables}
              rarity={rarity}
            />
          ) : (
            <RulesTextNote
              rules={rules}
              data-testid={`npc-trait-${trait}-text`}
            />
          )}
        </PopoverContent>
      </Popover>
    </li>
  )
}

export function NpcTraits({
  traits,
  rarity,
}: {
  traits: readonly string[]
  /** Only used for rarity-scaled tokens; trait values are global constants. */
  rarity: Rarity | undefined
}) {
  const { t } = useTranslation("library")

  return (
    <section className="flex flex-col gap-2" data-testid="npc-traits">
      <h3 className="text-sm font-medium">{t("npcs.traits")}</h3>
      {traits.length === 0 ? (
        <p
          className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground"
          data-testid="npc-traits-empty"
        >
          {t("npcs.noTraits")}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {traits.map((trait) => (
            <TraitChip key={trait} trait={trait} rarity={rarity} />
          ))}
        </ul>
      )}
    </section>
  )
}
