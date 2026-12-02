import { defaultPickerFilters } from "@/features/team-editor"
import type { PickerFilters } from "@/features/team-editor"

/** The Offense picker's filters: the team picker's, plus whether deployed units show. */
export interface OffenseFilters extends PickerFilters {
  showDeployed: boolean
}

/** Locked units start hidden (`ownedOnly`: only owned units can attack), shown by the page's Show
 *  locked units switch; deployed units start hidden too. Clear filters returns here. */
export const DEFAULT_OFFENSE_FILTERS: OffenseFilters = {
  ...defaultPickerFilters,
  ownedOnly: true,
  showDeployed: false,
}
