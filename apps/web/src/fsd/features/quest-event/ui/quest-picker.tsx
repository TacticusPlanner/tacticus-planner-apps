import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { formatDateRange, useDateLocale } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import type { QuestScheduleEntry } from "../model/quest-schedule"

export type QuestPickerHero = {
  id: string
  name: string | undefined
  /** The hero's run in the calendar, or undefined when the calendar has none. */
  run?: Pick<QuestScheduleEntry, "startUtc" | "endUtc" | "status">
}

/**
 * Picks which catalog quest the tab shows, by featured hero portrait and localized name, in calendar
 * order with each run's dates and a Live or Next mark (audit N2). Heroes the calendar does not list
 * come last. On mobile the trigger takes the toolbar's width. The trigger shows the hero's portrait
 * larger than the list rows: the header below it has no portrait of its own (feedback round 2).
 */
export function QuestPicker({
  heroes,
  value,
  onChange,
  isMobile,
}: {
  heroes: readonly QuestPickerHero[]
  value: string | null
  onChange: (heroId: string) => void
  isMobile: boolean
}) {
  const { t } = useTranslation(["quest", "characters"])
  const dateLocale = useDateLocale()
  if (heroes.length === 0) return null
  const selected = heroes.find((hero) => hero.id === value)
  const label = (hero: QuestPickerHero) =>
    hero.name
      ? t(`characters:${hero.id}`, { defaultValue: hero.name })
      : hero.id
  return (
    <Select onValueChange={onChange} value={value ?? undefined}>
      <SelectTrigger
        aria-label={t("quest:picker.label")}
        className={cn(
          "py-1 data-[size=default]:h-auto",
          isMobile ? "w-full min-w-0" : "w-80"
        )}
        data-testid="quest-picker"
      >
        <SelectValue placeholder={t("quest:picker.label")}>
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              <EntityIcon
                size="portrait-sm"
                alt=""
                className="rounded-full"
                src={characterIcon(selected.id as UnitId)}
              />
              <span className="truncate">{label(selected)}</span>
            </span>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {heroes.map((hero) => (
          <SelectItem data-hero={hero.id} key={hero.id} value={hero.id}>
            <EntityIcon
              size="icon"
              alt=""
              className="rounded-full"
              src={characterIcon(hero.id as UnitId)}
            />
            <span className="truncate">{label(hero)}</span>
            {hero.run ? (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 pl-2 text-xs text-muted-foreground tabular-nums">
                {formatDateRange(
                  hero.run.startUtc,
                  hero.run.endUtc,
                  dateLocale
                )}
                {hero.run.status === "live" || hero.run.status === "next" ? (
                  <Badge
                    data-testid={`quest-picker-${hero.run.status}`}
                    variant={hero.run.status === "live" ? "default" : "outline"}
                  >
                    {t(`quest:picker.${hero.run.status}`)}
                  </Badge>
                ) : null}
              </span>
            ) : null}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
