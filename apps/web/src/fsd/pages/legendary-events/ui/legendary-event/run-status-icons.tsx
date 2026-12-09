import { Coins } from "lucide-react"

import type { AscensionStep } from "@/entities/legendary-event"
import { ASCENSION_STEP_PROGRESSION } from "@/entities/legendary-event"
import { CompactProgression, EntityIcon } from "@/shared/ui"

const INLINE = "inline-block shrink-0 align-text-bottom"

/** The event currency's icon, or a generic coin when the datamine has none for the event. */
export function CurrencyIcon({
  src,
  label = "",
}: {
  src: string | undefined
  label?: string
}) {
  if (!src) {
    return (
      <Coins
        aria-label={label || undefined}
        aria-hidden={label ? undefined : true}
        className={`${INLINE} size-icon`}
        role={label ? "img" : undefined}
      />
    )
  }
  return <EntityIcon alt={label} className={INLINE} size="icon" src={src} />
}

/** The step's rarity and stars in place of "4 stars" (Run status feedback, Dec 9). */
export function StepIcon({ step }: { step: AscensionStep }) {
  return (
    <CompactProgression
      className="align-text-bottom"
      data-testid="run-status-step-icon"
      value={ASCENSION_STEP_PROGRESSION[step]}
    />
  )
}
