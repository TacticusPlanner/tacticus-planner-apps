import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import {
  displayName,
  fmtCompact,
  fmtFull,
  PlacementBadge,
  StatusChip,
  TeamStrip,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidEnemySummary,
  GuildRaidTopHit,
} from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { CaptureButton, NumberStepper } from "@/shared/ui"

import { usePerformanceContext } from "../../model/performance-context"
import { enemyKey } from "../../model/damage-view"
import { placements, shareOfBest } from "../../model/leaderboard-view"
import { EmptyFilter } from "../performance-states"

const MAX = 5

/** Leaderboard (spec: guild-performance-leaderboard): the best hits per boss, then per prime. */
export function LeaderboardTab() {
  const { t } = useTranslation("guildPerformance")
  const { summary, setView, flags } = usePerformanceContext()
  const isMobile = useIsMobile()
  const display = useRaidBossDisplay()
  const [bossTop, setBossTop] = useState(MAX)
  const [primeTop, setPrimeTop] = useState(3)
  const [showPrimes, setShowPrimes] = useState(false)

  const enemies = summary.enemies ?? []
  const ownRow = summary.players?.find((row) => row.player.isCaller) ?? null
  const ownOnly = flags.level === "ownOnly"
  // Own hits only: the caller's own best per encounter stands in for the guild's top hits.
  const topOf = (enemy: GuildRaidEnemySummary): GuildRaidTopHit[] => {
    if (!ownOnly) return [...(enemy.topHits ?? [])]
    const own = ownRow?.enemies.find((row) => enemyKey(row) === enemyKey(enemy))
    return own && ownRow
      ? [{ damage: own.maxDamage, units: null, player: ownRow.player }]
      : []
  }
  const withHits = enemies.filter((enemy) => topOf(enemy).length > 0)
  const bosses = withHits.filter((enemy) => enemy.encounterIndex === 0)
  const primes = withHits.filter((enemy) => enemy.encounterIndex > 0)

  if (withHits.length === 0) {
    return (
      <EmptyFilter
        picked={t("damage.emptyPicked")}
        reset={() =>
          setView({
            filter: {
              bosses: null,
              encounters: "Boss",
              damage: "Battle",
              kills: "Exclude",
            },
          })
        }
      />
    )
  }

  const visiblePrimes = isMobile && !showPrimes ? [] : primes
  return (
    <div className="flex flex-col gap-4">
      {ownOnly ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          {t("leaderboard.ownOnly")}
        </p>
      ) : (
        <div
          className="flex flex-wrap items-center gap-4"
          data-testid="gp-lb-topn"
        >
          <Stepper
            label={t("leaderboard.bossTop")}
            onChange={setBossTop}
            value={bossTop}
          />
          <Stepper
            label={t("leaderboard.primeTop")}
            onChange={setPrimeTop}
            value={primeTop}
          />
          <span className="text-xs text-muted-foreground">
            {t("leaderboard.max")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("leaderboard.counts", {
              bosses: bosses.length,
              primes: primes.length,
            })}
          </span>
        </div>
      )}
      {isMobile && bosses.length > 1 ? (
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          data-testid="gp-mobile-lb-jump"
        >
          {bosses.map((enemy) => (
            <Button
              key={enemyKey(enemy)}
              onClick={() =>
                document
                  .getElementById(`lb-${enemyKey(enemy)}`)
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              variant="outline"
            >
              {display.name(enemy.unitSetId)}
            </Button>
          ))}
        </div>
      ) : null}
      <h2 className="text-lg font-semibold">{t("leaderboard.bosses")}</h2>
      <CardGrid enemies={bosses} top={ownOnly ? 1 : bossTop} topOf={topOf} />
      {primes.length > 0 ? (
        <>
          <h2 className="text-lg font-semibold">{t("leaderboard.primes")}</h2>
          {isMobile && !showPrimes ? (
            <Button
              className="self-start"
              onClick={() => setShowPrimes(true)}
              variant="outline"
            >
              {t("leaderboard.showPrimes", { count: primes.length })}
            </Button>
          ) : (
            <CardGrid
              enemies={visiblePrimes}
              top={ownOnly ? 1 : primeTop}
              topOf={topOf}
            />
          )}
        </>
      ) : null}
    </div>
  )
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <NumberStepper
        labels={{
          value: label,
          decrease: t("leaderboard.fewer"),
          increase: t("leaderboard.more"),
        }}
        max={MAX}
        min={1}
        onChange={(next) => onChange(next ?? 1)}
        value={value}
      />
    </span>
  )
}

function CardGrid({
  enemies,
  top,
  topOf,
}: {
  enemies: readonly GuildRaidEnemySummary[]
  top: number
  topOf: (enemy: GuildRaidEnemySummary) => GuildRaidTopHit[]
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {enemies.map((enemy, index) => (
        <LeaderboardCard
          enemy={enemy}
          first={index === 0}
          hits={topOf(enemy).slice(0, top)}
          key={enemyKey(enemy)}
        />
      ))}
    </div>
  )
}

function LeaderboardCard({
  enemy,
  hits,
  first,
}: {
  enemy: GuildRaidEnemySummary
  hits: readonly GuildRaidTopHit[]
  first: boolean
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { flags, locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const card = useRef<HTMLElement>(null)
  const name = display.name(enemy.unitSetId)
  const best = hits[0]?.damage ?? 0
  const places = placements(hits.map((hit) => hit.damage))

  return (
    <section
      aria-label={name}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
      data-testid={first ? "gp-lb-card" : undefined}
      id={`lb-${enemyKey(enemy)}`}
      ref={card}
    >
      <header className="flex items-center gap-3">
        <EncounterIcon
          size="portrait-sm"
          slot={enemy.encounterIndex}
          unitSetId={enemy.unitSetId}
        />
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate font-semibold">{name}</h3>
          <span className="text-xs text-muted-foreground">
            {t("guildPerformance:damage.raritySet", {
              rarity: t(`progression:rarities.${enemy.difficulty}`, {
                defaultValue: enemy.difficulty,
              }),
              set: enemy.set + 1,
            })}
            {enemy.maxDamage != null
              ? ` · ${t("guildPerformance:leaderboard.best", { damage: fmtCompact(enemy.maxDamage, locale) })}`
              : ""}
          </span>
        </div>
        <span className="ml-auto">
          <CaptureButton
            fileName={`leaderboard-${enemyKey(enemy)}`}
            label={t("guildPerformance:capture", { name })}
            target={card}
          />
        </span>
      </header>
      <ol className="flex flex-col gap-1">
        {hits.map((hit, index) => {
          const who = displayName(hit.player, flags)
          const isCaller = who.kind === "named" && who.isCaller
          return (
            <li
              className={cn(
                "relative rounded-md px-2 py-1.5 transition-colors hover:bg-accent/10",
                isCaller && "bg-primary/10"
              )}
              data-testid={first && index === 0 ? "gp-lb-bar" : undefined}
              key={`${hit.damage}-${index}`}
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-md bg-primary/10"
                style={{ width: `${shareOfBest(hit.damage, best)}%` }}
              />
              {/* 24px badge · name over damage · the 160px stack (handout: Team strips, Leaderboard row). */}
              <span
                className={cn(
                  "relative grid min-h-15 items-center gap-3 text-sm",
                  flags.level === "ownOnly"
                    ? "grid-cols-[1.5rem_minmax(0,1fr)]"
                    : "grid-cols-[1.5rem_minmax(0,1fr)_10rem]"
                )}
              >
                <PlacementBadge place={places[index] ?? index + 1} />
                <span className="flex min-w-0 flex-col">
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="truncate">
                      {who.kind === "named"
                        ? who.label
                        : t("guildPerformance:damage.guildmate")}
                    </span>
                    {isCaller ? <StatusChip kind="you" /> : null}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {fmtFull(hit.damage, locale)}
                  </span>
                </span>
                {flags.level === "ownOnly" ? null : (
                  <TeamStrip layout="stack" units={hit.units} />
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
