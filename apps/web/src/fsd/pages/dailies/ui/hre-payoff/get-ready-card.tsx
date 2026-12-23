import { useTranslation } from "react-i18next"
import { gameModeTokenIcon, gemIcon } from "@workspace/game-catalog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { bankedEnergy, pointsForEnergy } from "@/entities/hre-mission"
import type { HrePrep, HrePrepTokens } from "@/entities/hre-mission"
import {
  dateTimeFormat,
  formatShortDate,
  useDateLocale,
  useNumberFormat,
} from "@/shared/lib"
import { energyIconUrl, EntityIcon } from "@/shared/ui"

import { pickRefill } from "../../model/hre-get-ready"
import type { HreTokenRow, RefillOption } from "../../model/hre-get-ready"
import { parseWhole } from "../../model/hre-payoff-view"
import { useHreGetReady } from "../../model/use-hre-get-ready"

/**
 * What to save before the event starts: the energy the refills until then put aside and the points it
 * scores on day 1, the Arena and Guild Raid tokens that can still be spent, and what to hold back.
 * Before the window opens (with the Tournament Arena just before the event) one line names its start.
 */
export function GetReadyCard({
  prep,
  startUtc,
  nowMs,
  heldEnergy,
  heldEnergyAt,
  refills,
  onEnergyChange,
  onRefillsChange,
}: {
  prep: HrePrep
  startUtc: string
  nowMs: number
  /** The energy set aside so far, or null for a full bar. */
  heldEnergy: number | null
  /** When it was entered (ms). */
  heldEnergyAt: number | null
  /** The saved refill choice, or null for the usual one. */
  refills: string | null
  onEnergyChange: (energy: number | null) => void
  onRefillsChange: (refills: string) => void
}) {
  const { t } = useTranslation("hre")
  const dateLocale = useDateLocale()
  const numbers = useNumberFormat()
  const eventStartMs = Date.parse(startUtc)
  const { energy, tokens, synced } = useHreGetReady(eventStartMs, nowMs)

  if (nowMs < prep.startMs) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="hre-get-ready-later"
      >
        {t(prep.arena ? "payoff.ready.laterArena" : "payoff.ready.later", {
          date: formatShortDate(prep.startMs, dateLocale),
        })}
      </p>
    )
  }

  const refill = energy ? pickRefill(energy.refills, refills) : null
  const bank =
    energy && refill
      ? bankedEnergy({
          held: heldEnergy,
          heldAtMs: heldEnergyAt,
          energyCap: energy.cap,
          refillsPerDay: refill.energy,
          nowMs,
          eventStartMs,
        })
      : null
  return (
    <Card data-testid="hre-get-ready">
      <CardHeader>
        <CardTitle>{t("payoff.ready.title")}</CardTitle>
        <CardDescription>{t("payoff.ready.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {energy && refill && bank ? (
          <div className="space-y-2">
            <p
              className="flex items-center gap-1.5 text-base font-semibold"
              data-testid="hre-get-ready-bank"
            >
              <EntityIcon
                alt=""
                className="shrink-0"
                size="icon"
                src={energyIconUrl}
              />
              {t("payoff.ready.bank", {
                energy: numbers.format(bank.energy),
                points: numbers.format(pointsForEnergy(bank.energy)),
              })}
            </p>
            <div className="grid grid-cols-2 items-end gap-3">
              <div className="min-w-0 space-y-1">
                <Label htmlFor="hre-get-ready-energy">
                  {t("payoff.ready.held")}
                </Label>
                <Input
                  aria-describedby={
                    refill.energy > 0 ? "hre-get-ready-energy-hint" : undefined
                  }
                  data-testid="hre-get-ready-energy"
                  id="hre-get-ready-energy"
                  inputMode="numeric"
                  min={0}
                  onChange={(event) =>
                    onEnergyChange(parseWhole(event.target.value))
                  }
                  placeholder={`${energy.cap}`}
                  type="number"
                  value={heldEnergy ?? ""}
                />
              </div>
              <div className="min-w-0 space-y-1">
                <Label htmlFor="hre-get-ready-refills">
                  {t("payoff.ready.refills")}
                </Label>
                <Select onValueChange={onRefillsChange} value={refill.key}>
                  <SelectTrigger
                    className="w-full"
                    data-testid="hre-get-ready-refills"
                    id="hre-get-ready-refills"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {energy.refills.map((option) => (
                      <SelectItem key={option.key} value={option.key}>
                        <RefillLabel option={option} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {refill.energy > 0 ? (
              <p
                className="text-muted-foreground"
                id="hre-get-ready-energy-hint"
              >
                {t("payoff.ready.heldHint")}
              </p>
            ) : null}
          </div>
        ) : null}
        {tokens.length > 0 ? (
          <ul className="space-y-2">
            {tokens.map((row) => (
              <TokenRow key={row.mode} nowMs={nowMs} row={row} />
            ))}
          </ul>
        ) : null}
        {synced ? null : (
          <p
            className="text-muted-foreground"
            data-testid="hre-get-ready-not-synced"
          >
            {t("payoff.ready.tokens.notSynced")}
          </p>
        )}
        <ul
          className="list-disc space-y-1 pl-4"
          data-testid="hre-get-ready-steps"
        >
          <li>
            {t("payoff.ready.steps.hold", {
              date: formatShortDate(startUtc, dateLocale),
            })}
          </li>
          {energy && refill && refill.energy > 0 ? (
            <li>
              {t("payoff.ready.steps.refill", {
                cap: numbers.format(energy.cap),
              })}
            </li>
          ) : null}
          <li>
            {t(
              prep.arena
                ? "payoff.ready.steps.inboxArena"
                : "payoff.ready.steps.inbox"
            )}
          </li>
        </ul>
      </CardContent>
    </Card>
  )
}

function RefillLabel({ option }: { option: RefillOption }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  if (option.key === "none") return <>{t("payoff.ready.refillNone")}</>
  if (option.gems.length === 0) return <>{t("payoff.ready.refillAd")}</>
  return (
    <span className="flex items-center gap-1">
      {t("payoff.ready.refillGems", {
        gems: option.gems.map((gems) => numbers.format(gems)).join(" + "),
      })}
      <EntityIcon
        alt={t("payoff.ready.blackstone")}
        size="icon"
        src={gemIcon()}
      />
    </span>
  )
}

/** One mode's tokens and what to do with them until the start. */
function TokenRow({ row, nowMs }: { row: HreTokenRow; nowMs: number }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const { held, max } = row.tokens
  return (
    <li
      className="flex items-start justify-between gap-3"
      data-testid={`hre-get-ready-${row.mode}`}
    >
      <span className="flex min-w-0 items-start gap-1.5">
        <EntityIcon
          alt=""
          className="shrink-0"
          size="icon"
          src={gameModeTokenIcon(row.mode)}
        />
        <span>
          <span className="font-medium">{t(`tokens.modes.${row.mode}`)}</span>
          <span className="block text-muted-foreground">
            <TokenAdvice nowMs={nowMs} tokens={row.tokens} />
          </span>
        </span>
      </span>
      <span className="shrink-0 font-medium tabular-nums">
        {t("payoff.ready.tokens.held", {
          held: numbers.format(held),
          max: numbers.format(max),
        })}
      </span>
    </li>
  )
}

function TokenAdvice({
  tokens,
  nowMs,
}: {
  tokens: HrePrepTokens
  nowMs: number
}) {
  const { t } = useTranslation("hre")
  const dateLocale = useDateLocale()
  const numbers = useNumberFormat()
  if (nowMs < tokens.freeUntilMs) {
    return (
      <>
        {t("payoff.ready.tokens.free", {
          when: dateTimeFormat(dateLocale, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }).format(tokens.freeUntilMs),
        })}
      </>
    )
  }
  if (tokens.spendable > 0) {
    return (
      <>
        {t("payoff.ready.tokens.spend", {
          spendable: numbers.format(tokens.spendable),
        })}
      </>
    )
  }
  return (
    <>
      {tokens.atStart >= tokens.max
        ? t("payoff.ready.tokens.keep")
        : t("payoff.ready.tokens.short", {
            tokens: numbers.format(tokens.atStart),
            max: numbers.format(tokens.max),
          })}
    </>
  )
}
