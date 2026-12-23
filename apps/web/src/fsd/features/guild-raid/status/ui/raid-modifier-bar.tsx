import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Check } from "lucide-react"

import { modifierIcon, useModifierText } from "@/entities/raid-boss"
import { EntityIcon, HintLines, HintTrigger } from "@/shared/ui"

import { nextModifierToActivate } from "../model/guild-raid-modifier-selection"
import type {
  GuildRaidModifierView,
  GuildRaidPrimeView,
} from "../model/guild-raid-status-view-model"
import { RaidHpBar } from "./raid-hp-bar"

/**
 * A prime's HP bar as the game draws it: cut into one segment per modifier, with the modifier's icon above
 * its segment and the text of the next one to activate below the bar. A modifier activates when its segment
 * is gone, and then turns grey with a check mark; every icon has its text in a hint, on hover, focus or tap.
 * With unknown HP there is no bar, and the icons stand in a row in the order they activate.
 */
export function RaidModifierBar({
  hp,
  modifiers,
  label,
}: Pick<GuildRaidPrimeView, "hp" | "modifiers"> & {
  /** The HP figures shown in the bar. */
  label: string
}) {
  const modifierText = useModifierText()
  const segments = hp.kind === "known" ? segmentsOf(modifiers, hp.max) : null
  const next = segments ? nextModifierToActivate(modifiers) : undefined
  return (
    <div className="flex w-full flex-col gap-1">
      {modifiers.length === 0 ? null : (
        <ul
          className={cn(
            segments ? "relative h-7" : "flex flex-wrap justify-center"
          )}
          data-testid="raid-modifier-bar"
        >
          {modifiers.map((modifier, index) => {
            const segment = segments?.[index]
            return (
              <li
                key={`${modifier.modifierId}-${index}`}
                className={cn(
                  segment && "absolute inset-y-0 flex justify-center"
                )}
                style={
                  segment && {
                    left: `${segment.start}%`,
                    width: `${segment.end - segment.start}%`,
                  }
                }
              >
                <ModifierIcon modifier={modifier} />
              </li>
            )
          })}
        </ul>
      )}
      {hp.kind === "known" ? (
        <RaidHpBar label={label} maximum={hp.max} remaining={hp.remaining}>
          {/* The last segment ends at the bar's own border. */}
          {segments?.slice(0, -1).map(({ start }) => (
            <span
              key={start}
              aria-hidden
              className="absolute inset-y-0 w-0.5 bg-foreground/60"
              style={{ left: `${start}%` }}
            />
          ))}
        </RaidHpBar>
      ) : null}
      {next ? (
        <span
          className="text-xs text-muted-foreground"
          data-testid="raid-next-modifier"
        >
          {modifierText(next.effect)}
        </span>
      ) : null}
    </div>
  )
}

/**
 * Each modifier's part of the bar in percent: from the HP where it activates up to where the one before it
 * did. Null when there are none or a threshold is unknown.
 */
function segmentsOf(
  modifiers: readonly GuildRaidModifierView[],
  maximum: number
) {
  if (modifiers.length === 0 || maximum <= 0) return null
  const segments: { start: number; end: number }[] = []
  let end = 100
  for (const { activation } of modifiers) {
    if (activation.kind === "unknown") return null
    const start = Math.min(end, (activation.remainingHp / maximum) * 100)
    segments.push({ start, end })
    end = start
  }
  return segments
}

function ModifierIcon({ modifier }: { modifier: GuildRaidModifierView }) {
  const { t } = useTranslation("dailies")
  const modifierText = useModifierText()
  const { activation, effect } = modifier
  const active = activation.kind === "known" && activation.active
  const text = modifierText(effect)
  const status =
    activation.kind === "unknown"
      ? t("guildRaids.status.modifierUnknown")
      : active
        ? t("guildRaids.status.modifierActive")
        : t("guildRaids.status.modifierThreshold", {
            hp: activation.remainingHp,
          })
  return (
    <HintTrigger
      className="h-full min-w-5 justify-center"
      hint={<HintLines lines={[text, status]} />}
      label={`${text}. ${status}`}
    >
      <span className="relative">
        <EntityIcon
          alt=""
          className={cn(
            // Two panels side by side on a tablet leave no room for eight larger icons.
            "md:max-lg:size-icon",
            active && "opacity-60 grayscale"
          )}
          size="icon-md"
          src={modifierIcon(effect)}
        />
        {active ? (
          <Check
            aria-hidden
            className="absolute -right-1 -bottom-1 size-icon-sm rounded-full bg-success-foreground stroke-3 p-0.5 text-background"
            data-testid="raid-modifier-active"
          />
        ) : null}
      </span>
    </HintTrigger>
  )
}
