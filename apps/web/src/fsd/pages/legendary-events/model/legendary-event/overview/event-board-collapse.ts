/** How many of a column's units the board leaves out: those past the best `shown` until Show all,
 *  none after (feedback Dec 10: the list is the best seven or every unit, never collapsed to the
 *  headings). */
export function hiddenUnitCount(
  units: number,
  showAll: boolean,
  shown: number
): number {
  return showAll ? 0 : Math.max(0, units - shown)
}
