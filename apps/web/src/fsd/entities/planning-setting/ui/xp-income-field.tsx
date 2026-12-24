import { useState } from "react"
import { useTranslation } from "react-i18next"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { numberFormat } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import { LocalReadFailure, SegmentedControl } from "@/shared/ui"

import {
  DEFAULT_XP_ANSWERS,
  xpIncomeMode,
  xpPerDayFrom,
} from "../model/xp-income"
import type { XpIncome, XpIncomeMode } from "../model/xp-income"
import { useXpCalculator } from "../model/use-xp-per-day"
import type { XpCalculator } from "../model/use-xp-per-day"
import { XpIncomeCalculatorFields } from "./xp-income-calculator-fields"

const MODES: readonly XpIncomeMode[] = ["off", "typed", "calculator"]

type XpIncomeFieldProps = {
  income: XpIncome
  bookRarity: Rarity
  onChange: (income: XpIncome) => void
}

/**
 * The account's XP income: not counted, books a day the player types, or worked out from a few
 * answers. Books are of the chosen XP-book rarity; the account stores XP, so changing the rarity
 * keeps the income. It waits for the settings and for what the calculator reads: an edit replaces
 * the whole income, and switching from the calculator to a typed amount starts from its figure.
 */
export function XpIncomeField({
  settingsStatus,
  onRetrySettings,
  ...props
}: XpIncomeFieldProps & {
  settingsStatus: ReadState<unknown>["status"]
  onRetrySettings: () => void
}) {
  const { t } = useTranslation()
  const calculator = useXpCalculator()
  if (settingsStatus === "ready" && calculator.status === "ready")
    return <XpIncomeControls {...props} calculator={calculator.data} />

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="planning-settings-xp-income"
    >
      <span className="text-sm font-medium">
        {t("goals.planningSettings.xpIncome.label")}
      </span>
      {settingsStatus === "error" ? (
        <div className="flex flex-col items-start gap-2 text-sm" role="alert">
          <p className="text-muted-foreground">
            {t("goals.planningSettings.loadFailed")}
          </p>
          <Button onClick={onRetrySettings} size="sm" variant="outline">
            {t("localData.retry")}
          </Button>
        </div>
      ) : calculator.status === "error" ? (
        <LocalReadFailure retry={calculator.retry} />
      ) : (
        <Skeleton
          className="h-9 w-full"
          data-testid="planning-settings-xp-income-loading"
        />
      )}
    </div>
  )
}

function XpIncomeControls({
  income,
  bookRarity,
  onChange,
  calculator,
}: XpIncomeFieldProps & { calculator: XpCalculator }) {
  const { t, i18n } = useTranslation(["common", "progression"])
  const stored = xpIncomeMode(income)
  // A typed amount of nothing is saved as not counted, so the choice itself lives here: clearing the
  // amount must not take its input away.
  const [typing, setTyping] = useState(stored === "typed")
  const mode = stored === "off" && typing ? "typed" : stored
  const bookXp = calculator.xpByBook[bookRarity]
  const calculated = income.calculator
    ? xpPerDayFrom(calculator.weekly(income.calculator))
    : 0

  const changeMode = (next: XpIncomeMode) => {
    setTyping(next === "typed")
    if (next === "calculator") {
      onChange({
        xpPerDay: null,
        calculator: income.calculator ?? DEFAULT_XP_ANSWERS,
      })
      return
    }
    // The calculator's figure is the start for a typed one; its answers stay saved either way.
    const xpPerDay =
      next === "typed" && stored === "calculator" ? Math.round(calculated) : 0
    onChange({ ...income, xpPerDay })
  }

  const books = (xp: number) =>
    numberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 }).format(
      bookXp > 0 ? xp / bookXp : 0
    )
  const whole = (xp: number) =>
    numberFormat(i18n.resolvedLanguage).format(Math.round(xp))
  const rarity = t(`progression:rarities.${bookRarity}`)

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="planning-settings-xp-income"
    >
      <SegmentedControl
        label={t("goals.planningSettings.xpIncome.label")}
        onValueChange={(next) => changeMode(next)}
        options={MODES.map((value) => ({
          value,
          label: t(`goals.planningSettings.xpIncome.modes.${value}`),
        }))}
        stacked
        testId="planning-settings-xp-income-mode"
        value={mode}
      />
      <p className="text-sm text-muted-foreground">
        {t(`goals.planningSettings.xpIncome.hints.${mode}`)}
      </p>
      {mode === "typed" ? (
        <Field>
          <FieldLabel htmlFor="planning-settings-xp-books">
            {t("goals.planningSettings.xpIncome.booksPerDay", { rarity })}
          </FieldLabel>
          <BooksInput
            books={(income.xpPerDay ?? 0) / bookXp}
            // Another rarity shows the same XP as another number of books.
            key={bookRarity}
            onChange={(value) =>
              onChange({ ...income, xpPerDay: Math.round(value * bookXp) })
            }
          />
          <p
            className="text-sm text-muted-foreground"
            data-testid="planning-settings-xp-typed"
          >
            {t("goals.planningSettings.xpIncome.xpPerDay", {
              xp: whole(income.xpPerDay ?? 0),
            })}
          </p>
        </Field>
      ) : null}
      {mode === "calculator" && income.calculator ? (
        <XpIncomeCalculatorFields
          answers={income.calculator}
          blueStarCharacterIds={calculator.blueStarCharacterIds}
          bookRarity={bookRarity}
          bookXp={bookXp}
          onChange={(answers) =>
            onChange({ xpPerDay: null, calculator: answers })
          }
          summary={t("goals.planningSettings.xpIncome.total", {
            books: books(calculated),
            rarity,
            xp: whole(calculated),
          })}
          weekly={calculator.weekly(income.calculator)}
        />
      ) : null}
    </div>
  )
}

const MAX_BOOKS_PER_DAY = 1000

/** Books a day, a decimal; saved on blur or Enter. An unreadable entry goes back to the saved one. */
function BooksInput({
  books,
  onChange,
}: {
  books: number
  onChange: (books: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = books > 0 ? String(Number(books.toFixed(2))) : ""
  const commit = () => {
    if (draft === null) return
    const value = Number(draft.replace(",", ".") || "0")
    setDraft(null)
    if (Number.isFinite(value) && value >= 0 && draft !== shown)
      onChange(Math.min(value, MAX_BOOKS_PER_DAY))
  }
  return (
    <Input
      data-testid="planning-settings-xp-books"
      id="planning-settings-xp-books"
      inputMode="decimal"
      onBlur={commit}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit()
      }}
      placeholder="0"
      value={draft ?? shown}
    />
  )
}
