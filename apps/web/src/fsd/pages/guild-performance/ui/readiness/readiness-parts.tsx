import { useTranslation } from "react-i18next"
import { gameModeTokenIcon } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import { useDateLocale } from "@/shared/lib"
import { EntityIcon, HintTrigger } from "@/shared/ui"

import { countText } from "../../model/readiness-view"
import type {
  ReadinessRowView,
  ReadinessTokens,
} from "../../model/readiness-view"
import type { RaidComp } from "../../model/use-raid-comps"

/** One pip per token slot, filled to the count and pale up to the most it can be, with the count as text. */
export function TokenPips({ tokens }: { tokens: ReadinessTokens }) {
  const { t } = useTranslation("guildPerformance")
  const locale = useDateLocale()
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className="inline-flex gap-1">
        {Array.from({ length: tokens.max }, (_, index) => (
          <span
            className={cn(
              "size-2.5 rounded-full",
              index >= tokens.atMost
                ? "border border-muted-foreground"
                : index >= tokens.current
                  ? "border border-primary bg-primary/30"
                  : tokens.capped
                    ? "bg-destructive"
                    : "bg-primary"
            )}
            key={index}
          />
        ))}
      </span>
      <span className="tabular-nums">
        {t("readiness.count", {
          current: countText(tokens.current, tokens.atMost, locale),
          max: tokens.max,
        })}
      </span>
      {tokens.capped ? (
        <span className="text-xs font-medium text-destructive">
          {t("readiness.capped")}
        </span>
      ) : null}
    </span>
  )
}

/** The game's bomb, faded until it is ready; the caller writes or names the state. */
export function BombIcon({ ready }: { ready: boolean }) {
  return (
    <EntityIcon
      alt=""
      className={cn("shrink-0", !ready && "opacity-40 grayscale")}
      size="icon"
      src={gameModeTokenIcon("bombTokens")}
    />
  )
}

/** An icon per raid comp the player has used, named on hover, focus and tap. */
export function CompIcons({
  ids,
  comp,
}: {
  ids: readonly string[]
  comp: (id: string) => RaidComp
}) {
  if (ids.length === 0) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-flex flex-wrap gap-1">
      {ids.map((id) => {
        const { name, portrait } = comp(id)
        return (
          <HintTrigger key={id} label={name}>
            {portrait ? (
              <EntityIcon
                alt=""
                className="rounded-full"
                size="portrait-xs"
                src={portrait}
              />
            ) : (
              <span className="text-xs">{name}</span>
            )}
          </HintTrigger>
        )
      })}
    </span>
  )
}

/** Why a row has no figures. */
export function NoFigures({ state }: { state: ReadinessRowView["state"] }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <span className="text-xs text-muted-foreground">
      {state === "NoData"
        ? t("readiness.noDataRow")
        : t("readiness.notSharedRow")}
    </span>
  )
}
