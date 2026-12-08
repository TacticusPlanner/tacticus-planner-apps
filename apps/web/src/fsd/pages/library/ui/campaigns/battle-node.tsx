import type { CSSProperties } from "react"
import { battleNodeSprites } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import { NpcPortrait } from "@/entities/npc"

import type { BattleNodeKind } from "../../model/campaigns/campaign-library"

/** Where a sprite sits in the node's square box, in percent of its side. */
interface Placement {
  left: number
  top: number
  width: number
  height: number
  mirrored?: boolean
}

// Measured on the game's sprites: the elite ring is 474 px around a 296 px frame; the laurels
// (187 x 158) hug a 128 px frame from just above its top; each boss wing (512 x 381) starts under
// the middle of the ring and reaches past its side.
const FRAME: Placement = { left: 22, top: 22, width: 56, height: 57.5 }
const ELITE_RING: Placement = { left: 5, top: 5, width: 90, height: 90 }
const LAUREL: Placement = { left: 9, top: 21, width: 82, height: 69 }
const WING_RIGHT: Placement = { left: 46, top: 45, width: 63, height: 47 }
const WING_LEFT: Placement = { ...WING_RIGHT, left: -9, mirrored: true }
const BOSS: Placement = { left: 38, top: 67, width: 24, height: 24 }

// The game draws a challenge node as the elite ring in orange-red around a maroon frame, glowing
// blue on the map; the datamine has no sprite for it, so the shared sprites are tinted.
const CHALLENGE_RING_FILTER = "hue-rotate(-18deg) saturate(1.6)"
const CHALLENGE_FRAME_FILTER =
  "hue-rotate(150deg) saturate(1.4) brightness(1.35)"
const CHALLENGE_GLOW = "drop-shadow(0 0 0.3rem rgb(56 132 255 / 0.8))"

const position = ({ left, top, width, height, mirrored }: Placement) =>
  ({
    left: `${left}%`,
    top: `${top}%`,
    width: `${width}%`,
    height: `${height}%`,
    transform: mirrored ? "scaleX(-1)" : undefined,
  }) satisfies CSSProperties

function Sprite({
  src,
  placement,
  filter,
}: {
  src: string
  placement: Placement
  filter?: string
}) {
  return (
    <img
      alt=""
      className="absolute max-w-none"
      loading="lazy"
      src={src}
      style={{ ...position(placement), filter }}
    />
  )
}

/**
 * A battle's number in the frame the game's campaign map draws around it (see `battleNodeKind`):
 * round, round with laurels for a boss, the spiky elite ring, the ring with wings for an elite boss,
 * or the red ring of a challenge battle; a boss battle shows its boss's portrait under the number.
 * Decorative: the row it sits in names the battle.
 */
export function BattleNode({
  kind,
  label,
  boss,
  className,
}: {
  kind: BattleNodeKind
  /** The number as the game prints it ("13", "13B"). */
  label: string
  /** The boss on the node: a character or NPC id, and its name. */
  boss?: { id: string; name: string }
  className?: string
}) {
  const sprites = battleNodeSprites()
  const challenge = kind === "challenge"
  const elite = kind === "elite" || kind === "eliteBoss" || challenge
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block size-portrait-md shrink-0",
        className
      )}
      data-kind={kind}
      data-testid="battle-node"
      style={challenge ? { filter: CHALLENGE_GLOW } : undefined}
    >
      {kind === "eliteBoss" ? (
        <>
          <Sprite placement={WING_LEFT} src={sprites.eliteWing} />
          <Sprite placement={WING_RIGHT} src={sprites.eliteWing} />
        </>
      ) : null}
      {kind === "boss" ? (
        <Sprite placement={LAUREL} src={sprites.laurel} />
      ) : null}
      <Sprite
        filter={challenge ? CHALLENGE_FRAME_FILTER : undefined}
        placement={FRAME}
        src={sprites.frame}
      />
      {elite ? (
        <Sprite
          filter={challenge ? CHALLENGE_RING_FILTER : undefined}
          placement={ELITE_RING}
          src={sprites.eliteRing}
        />
      ) : null}
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center font-bold text-white tabular-nums [text-shadow:0_1px_2px_black]",
          label.length > 2 ? "text-xs" : "text-sm",
          // Room for the boss portrait under the number.
          boss && "pb-3"
        )}
      >
        {label}
      </span>
      {boss ? (
        <span className="absolute" style={position(BOSS)}>
          <NpcPortrait
            characterId={boss.id}
            className="size-full ring-1 ring-black/60"
            name={boss.name}
            size="icon"
            variationId={boss.id}
          />
        </span>
      ) : null}
    </span>
  )
}
