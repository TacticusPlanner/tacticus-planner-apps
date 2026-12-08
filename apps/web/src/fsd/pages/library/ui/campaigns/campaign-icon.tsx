import type { GameIcon } from "@workspace/game-catalog"

import { EntityIcon } from "@/shared/ui"

/**
 * A campaign's icon in a 4:3 box one `icon-2xl` high. The game's Elite and Extremis icons are
 * winged and wider than the round Standard and Mirror ones, so in a square box they shrank to fit
 * the width; the wider box lets every campaign icon fill the same height.
 *
 * An Extremis icon is layered in a square box whose winged ring spans the width at 234/256 of its
 * height, so that box is 256/234 of the row high (overflowing it top and bottom by the empty strips)
 * to draw the ring as high as the Elite icons.
 */
export function CampaignIcon({ src }: { src: GameIcon }) {
  if (typeof src === "string") {
    return (
      <EntityIcon
        alt=""
        className="aspect-4/3 h-icon-2xl w-auto shrink-0"
        src={src}
      />
    )
  }
  return (
    <span className="inline-flex aspect-4/3 h-icon-2xl shrink-0 items-center justify-center">
      <EntityIcon alt="" className="h-[109.4%] w-auto" src={src} />
    </span>
  )
}
