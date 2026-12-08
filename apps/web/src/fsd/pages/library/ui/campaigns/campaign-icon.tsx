import { EntityIcon } from "@/shared/ui"

/**
 * A campaign's icon in a 4:3 box one `icon-2xl` high. The game's Elite and Extremis icons are
 * winged and wider than the round Standard and Mirror ones, so in a square box they shrank to fit
 * the width; the wider box lets every campaign icon fill the same height.
 */
export function CampaignIcon({ src }: { src: string }) {
  return (
    <EntityIcon
      alt=""
      className="aspect-4/3 h-icon-2xl w-auto shrink-0"
      src={src}
    />
  )
}
