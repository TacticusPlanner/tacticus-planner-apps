import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { numberFormat } from "../lib"

import { EntityIcon } from "./entity-icon"
import { HintLines, HintTrigger } from "./hint-trigger"
import type { ResourceChip } from "./resource-chip.model"

/**
 * Resource chips in a wrapping row, in the order given: each is a hint naming the resource; a folded
 * chip (`foldResourceChips`) opens a popover listing its rarities instead. Shared by the Goals page's
 * remaining resources and the quest's rewards still to earn.
 */
export function ResourceChipList({
  chips,
  className,
  testIdPrefix = "resource",
}: {
  chips: readonly ResourceChip[]
  className?: string
  /** Prefix of the test ids (`<prefix>-chips`, `<prefix>-chip`, `-chip-group`, `-chip-breakdown`). */
  testIdPrefix?: string
}) {
  const { t, i18n } = useTranslation(["common"])
  if (chips.length === 0) return null

  const format = numberFormat(i18n.resolvedLanguage)
  const label = (chip: ResourceChip) =>
    chip.pool
      ? t("goals.resourceChips.poolLabel", {
          name: chip.name,
          available: format.format(chip.pool.available),
          needed: format.format(chip.pool.needed),
        })
      : t("goals.resourceChips.chipLabel", {
          name: chip.name,
          quantity: chip.text,
        })
  const tooltip = (chip: ResourceChip) =>
    chip.hint ? `${label(chip)}\n${chip.hint}` : label(chip)
  return (
    <ul
      className={cn("flex flex-wrap gap-x-2.5 gap-y-1 text-sm", className)}
      data-testid={`${testIdPrefix}-chips`}
    >
      {chips.map((chip) => (
        <li data-testid={`${testIdPrefix}-chip`} key={chip.key}>
          {chip.parts ? (
            <Popover>
              <PopoverTrigger asChild>
                <Pressable
                  aria-label={t("goals.resourceChips.byRarityLabel", {
                    label: tooltip(chip),
                  })}
                  className="-mx-1 flex items-center gap-0.5 rounded-md px-1"
                  data-testid={`${testIdPrefix}-chip-group`}
                >
                  <ChipFace chip={chip} />
                  <ChevronDown
                    aria-hidden="true"
                    className="size-icon-sm text-muted-foreground"
                  />
                </Pressable>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="gap-2"
                data-testid={`${testIdPrefix}-chip-breakdown`}
              >
                <PopoverTitle>{chip.name}</PopoverTitle>
                <ul className="grid gap-1.5">
                  {chip.parts.map((part) => (
                    <li
                      className="flex items-center justify-between gap-4"
                      key={part.key}
                    >
                      <span className="flex items-center gap-2">
                        <ChipIcon chip={part} />
                        {part.name}
                      </span>
                      <span className="tabular-nums">
                        {part.display ?? part.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          ) : (
            <HintTrigger
              className="gap-1 tabular-nums"
              hint={<HintLines lines={tooltip(chip).split("\n")} />}
              label={tooltip(chip)}
            >
              <ChipFace chip={chip} />
            </HintTrigger>
          )}
        </li>
      ))}
    </ul>
  )
}

function ChipIcon({ chip }: { chip: ResourceChip }) {
  return <EntityIcon size="icon" alt="" className="shrink-0" src={chip.icon} />
}

/** A chip's icon and figure. Its name is on the control around it (a hint or the rarity popover). */
function ChipFace({ chip }: { chip: ResourceChip }) {
  return (
    <span aria-hidden className="flex items-center gap-1 tabular-nums">
      <ChipIcon chip={chip} />
      <span>{chip.display ?? chip.text}</span>
    </span>
  )
}
