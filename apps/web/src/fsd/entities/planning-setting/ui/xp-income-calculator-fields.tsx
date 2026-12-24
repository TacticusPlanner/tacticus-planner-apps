import { useId, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { Rarity } from "@workspace/game-domain"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Switch } from "@workspace/ui/components/switch"

import { numberFormat } from "@/shared/lib"
import { CollapsibleSection, NumberStepper } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import {
  BOSSES_PER_LOOP,
  ELITE_RAID_ENERGY,
  NON_ELITE_RAID_ENERGY,
} from "../model/xp-income"
import type { XpIncomeCalculator, XpSource } from "../model/xp-income"
import { xpBookRarityOptions } from "../model/types"

const LEAGUES: readonly XpIncomeCalculator["arenaLeague"][] = [
  "None",
  "HonorGuard",
  "Captain",
  "ChapterMaster",
]
const INCURSION_LEVELS: readonly XpIncomeCalculator["incursionLevel"][] = [
  "Legendary10",
  "Legendary12",
  "Mythic",
]
const MAX_RAID_LOOPS = 50
const MAX_ENERGY = 960
const MAX_CRUSADE_BOOKS = 4
const MAX_OTHER_BOOKS = 1000

type CountedAnswer =
  | "raidLoops"
  | "extraBossesAfterLoops"
  | "extraRaidBosses"
  | "eliteEnergyPerDay"
  | "nonEliteEnergyPerDay"
  | "crusadeBooksPerWeek"

/** The calculator's plain strings under `goals.planningSettings.xpIncome`. */
type XpIncomeText =
  | CountedAnswer
  | `leagues.${XpIncomeCalculator["arenaLeague"]}`
  | `incursionLevels.${XpIncomeCalculator["incursionLevel"]}`
  | `sources.${XpSource}`
  | "calculatorTitle"
  | "arenaLeague"
  | "loopsRaids"
  | "raidClearRarity"
  | "buysBooksFromRogueTrader"
  | "noBlueStarCharacters"
  | "hasBlueStarMow"
  | "incursionLevel"
  | "onslaughtsMythicWinged"

/** The XP income calculator's questions, one block per source with the books a week it gives. */
export function XpIncomeCalculatorFields({
  answers,
  blueStarCharacterIds,
  bookRarity,
  bookXp,
  weekly,
  summary,
  onChange,
}: {
  answers: XpIncomeCalculator
  blueStarCharacterIds: readonly string[]
  bookRarity: Rarity
  /** The XP one book of `bookRarity` gives. */
  bookXp: number
  weekly: Record<XpSource, number>
  summary: string
  onChange: (answers: XpIncomeCalculator) => void
}) {
  const { t, i18n } = useTranslation(["common", "progression"])
  const unitName = useUnitName()
  const [open, setOpen] = useState(true)
  const set = (edit: Partial<XpIncomeCalculator>) =>
    onChange({ ...answers, ...edit })
  const text = (key: XpIncomeText) =>
    t(`goals.planningSettings.xpIncome.${key}`)
  const booksPerWeek = (source: XpSource) =>
    t("goals.planningSettings.xpIncome.booksPerWeek", {
      books: numberFormat(i18n.resolvedLanguage, {
        maximumFractionDigits: 1,
      }).format(bookXp > 0 ? weekly[source] / bookXp : 0),
    })
  const stepper = (
    key: CountedAnswer,
    value: number,
    max: number,
    apply: (value: number) => void,
    step = 1
  ) => (
    <Row label={text(key)}>
      <NumberStepper
        data-testid={`xp-income-${key}`}
        labels={{
          value: text(key),
          decrease: `${text(key)} −`,
          increase: `${text(key)} +`,
        }}
        max={max}
        min={0}
        onChange={(next) => apply(next ?? 0)}
        step={step}
        value={value}
      />
    </Row>
  )

  return (
    <CollapsibleSection
      headingLevel="h3"
      onOpenChange={setOpen}
      open={open}
      summary={summary}
      summaryTestId="planning-settings-xp-total"
      testId="planning-settings-xp-calculator"
      title={text("calculatorTitle")}
      toggleTestId="planning-settings-xp-calculator-toggle"
    >
      <div className="flex flex-col gap-5">
        <Source amount={booksPerWeek("arena")} title={text("sources.arena")}>
          <Row label={text("arenaLeague")}>
            <Choice
              label={text("arenaLeague")}
              onChange={(arenaLeague) => set({ arenaLeague })}
              options={LEAGUES.map((value) => ({
                value,
                label: text(`leagues.${value}`),
              }))}
              testId="xp-income-arenaLeague"
              value={answers.arenaLeague}
            />
          </Row>
        </Source>

        <Source
          amount={booksPerWeek("guildRaid")}
          title={text("sources.guildRaid")}
        >
          <ToggleRow
            checked={answers.loopsRaids}
            label={text("loopsRaids")}
            onChange={(loopsRaids) => set({ loopsRaids })}
            testId="xp-income-loopsRaids"
          />
          {answers.loopsRaids ? (
            <>
              {stepper(
                "raidLoops",
                answers.raidLoops,
                MAX_RAID_LOOPS,
                (raidLoops) => set({ raidLoops })
              )}
              {stepper(
                "extraBossesAfterLoops",
                answers.extraBossesAfterLoops,
                BOSSES_PER_LOOP - 1,
                (extraBossesAfterLoops) => set({ extraBossesAfterLoops })
              )}
            </>
          ) : (
            <>
              <Row label={text("raidClearRarity")}>
                <Choice
                  label={text("raidClearRarity")}
                  onChange={(raidClearRarity) => set({ raidClearRarity })}
                  options={xpBookRarityOptions.map((value) => ({
                    value,
                    label: t(`progression:rarities.${value}`),
                  }))}
                  testId="xp-income-raidClearRarity"
                  value={answers.raidClearRarity}
                />
              </Row>
              {stepper(
                "extraRaidBosses",
                answers.extraRaidBosses,
                BOSSES_PER_LOOP - 1,
                (extraRaidBosses) => set({ extraRaidBosses })
              )}
            </>
          )}
        </Source>

        <Source amount={booksPerWeek("trader")} title={text("sources.trader")}>
          <ToggleRow
            checked={answers.buysBooksFromRogueTrader}
            label={text("buysBooksFromRogueTrader")}
            onChange={(buysBooksFromRogueTrader) =>
              set({ buysBooksFromRogueTrader })
            }
            testId="xp-income-buysBooksFromRogueTrader"
          />
          {answers.buysBooksFromRogueTrader ? (
            <>
              <p className="text-sm text-muted-foreground">
                {blueStarCharacterIds.length > 0
                  ? t("goals.planningSettings.xpIncome.blueStarCharacters", {
                      names: blueStarCharacterIds
                        .map((id) => unitName("Character", id))
                        .join(", "),
                    })
                  : text("noBlueStarCharacters")}
              </p>
              <ToggleRow
                checked={answers.hasBlueStarMow}
                label={text("hasBlueStarMow")}
                onChange={(hasBlueStarMow) => set({ hasBlueStarMow })}
                testId="xp-income-hasBlueStarMow"
              />
              {answers.hasBlueStarMow ? (
                <Row label={text("incursionLevel")}>
                  <Choice
                    label={text("incursionLevel")}
                    onChange={(incursionLevel) => set({ incursionLevel })}
                    options={INCURSION_LEVELS.map((value) => ({
                      value,
                      label: text(`incursionLevels.${value}`),
                    }))}
                    testId="xp-income-incursionLevel"
                    value={answers.incursionLevel}
                  />
                </Row>
              ) : null}
              <ToggleRow
                checked={answers.onslaughtsMythicWinged}
                label={text("onslaughtsMythicWinged")}
                onChange={(onslaughtsMythicWinged) =>
                  set({ onslaughtsMythicWinged })
                }
                testId="xp-income-onslaughtsMythicWinged"
              />
              {stepper(
                "eliteEnergyPerDay",
                answers.eliteEnergyPerDay,
                MAX_ENERGY,
                (eliteEnergyPerDay) => set({ eliteEnergyPerDay }),
                ELITE_RAID_ENERGY
              )}
              {stepper(
                "nonEliteEnergyPerDay",
                answers.nonEliteEnergyPerDay,
                MAX_ENERGY,
                (nonEliteEnergyPerDay) => set({ nonEliteEnergyPerDay }),
                NON_ELITE_RAID_ENERGY
              )}
            </>
          ) : null}
        </Source>

        <Source
          amount={booksPerWeek("crusade")}
          title={text("sources.crusade")}
        >
          {stepper(
            "crusadeBooksPerWeek",
            answers.crusadeBooksPerWeek,
            MAX_CRUSADE_BOOKS,
            (crusadeBooksPerWeek) => set({ crusadeBooksPerWeek })
          )}
        </Source>

        <Source amount={booksPerWeek("other")} title={text("sources.other")}>
          <Row
            label={t("goals.planningSettings.xpIncome.otherBooksPerWeek", {
              rarity: t(`progression:rarities.${bookRarity}`),
            })}
          >
            <NumberStepper
              data-testid="xp-income-otherXpPerWeek"
              labels={{
                value: text("sources.other"),
                decrease: `${text("sources.other")} −`,
                increase: `${text("sources.other")} +`,
              }}
              max={MAX_OTHER_BOOKS}
              min={0}
              onChange={(books) =>
                set({ otherXpPerWeek: (books ?? 0) * bookXp })
              }
              value={
                bookXp > 0 ? Math.round(answers.otherXpPerWeek / bookXp) : 0
              }
            />
          </Row>
        </Source>
      </div>
    </CollapsibleSection>
  )
}

function Source({
  title,
  amount,
  children,
}: {
  title: string
  amount: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-sm font-semibold">{title}</h4>
        <span className="text-sm text-muted-foreground tabular-nums">
          {amount}
        </span>
      </div>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <span className="min-w-0 flex-1 basis-40 text-sm">{label}</span>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function ToggleRow({
  label,
  checked,
  onChange,
  testId,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  testId: string
}) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-3">
      <label className="min-w-0 flex-1 text-sm" htmlFor={id}>
        {label}
      </label>
      <Switch
        checked={checked}
        data-testid={testId}
        id={id}
        onCheckedChange={onChange}
      />
    </div>
  )
}

function Choice<TValue extends string>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string
  value: TValue
  options: readonly { value: TValue; label: string }[]
  onChange: (value: TValue) => void
  testId: string
}) {
  return (
    <Select onValueChange={(next) => onChange(next as TValue)} value={value}>
      <SelectTrigger aria-label={label} className="w-40" data-testid={testId}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
