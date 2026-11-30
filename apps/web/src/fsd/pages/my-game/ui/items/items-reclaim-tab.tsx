import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { useItemName, useItemSlotName } from "@/shared/equipment"
import { EmptyState } from "@/shared/ui"

import { planReclaim } from "../../model/items/reclaim"
import {
  DEFAULT_RECLAIM_QUERY,
  activeReclaimFilterCount,
  filterReclaimStacks,
  groupReclaimStacks,
} from "../../model/items/reclaim-query"
import type { ReclaimQuery } from "../../model/items/reclaim-query"
import { itemCharacterIndex } from "../../model/items/pieces-query"
import { suggestedCopies } from "../../model/items/suggestions"
import { useReclaimQuery } from "../../model/items/use-reclaim-query"
import { useItemsOutlet } from "./items-outlet"
import { ReclaimList, ReclaimSummary } from "./reclaim/reclaim-list"
import { ReclaimToolbar } from "./reclaim/reclaim-toolbar"

/**
 * My game > Items > Reclaim: the spare copies safe to turn into salvage (row 10 B), what they'd
 * return, and why each stack is or isn't safe. It only advises: the player reclaims in the game.
 */
export function ItemsReclaimTab() {
  const { t, i18n } = useTranslation(["myItems", "factions"])
  const { owned, suggestions, itemsById, charactersById } = useItemsOutlet()
  const { query, update } = useReclaimQuery()
  const itemName = useItemName()
  const slotName = useItemSlotName()

  const plan = useMemo(
    () =>
      planReclaim({
        owned,
        catalogCharacters: charactersById,
        itemsById,
        reserved: suggestedCopies(suggestions),
      }),
    [owned, charactersById, itemsById, suggestions]
  )
  const characters = useMemo(
    () => itemCharacterIndex(owned.characters),
    [owned.characters]
  )
  const factions = useMemo(
    () =>
      [...new Set(owned.characters.map((c) => c.faction))]
        .map((id) => ({ id, name: t(`factions:${id}`, { defaultValue: id }) }))
        .toSorted((a, b) => a.name.localeCompare(b.name, i18n.language)),
    [owned.characters, t, i18n.language]
  )
  const groups = useMemo(
    () =>
      groupReclaimStacks(
        filterReclaimStacks(plan.stacks, query, {
          nameOf: itemName,
          locale: i18n.language,
          characters,
        }),
        query.group
      ),
    [plan.stacks, query, itemName, i18n.language, characters]
  )

  return (
    <div className="flex flex-col gap-4">
      <ReclaimToolbar factions={factions} query={query} update={update} />
      <ReclaimSummary plan={plan} />
      {groups.length > 0 ? (
        <ReclaimList
          group={query.group}
          groups={groups}
          itemName={itemName}
          slotName={slotName}
        />
      ) : (
        <ReclaimEmpty query={query} update={update} />
      )}
    </div>
  )
}

/**
 * Why nothing is listed. The search or "Upgraded only" hiding stacks is a no-match (Clear search, or
 * Clear filters back to the defaults); "Safe only" alone means nothing is safe yet (Show all spares);
 * with neither, there are no spares at all.
 */
function ReclaimEmpty({
  query,
  update,
}: {
  query: ReclaimQuery
  update: (patch: Partial<ReclaimQuery>) => void
}) {
  const { t } = useTranslation("myItems")
  const filtered = query.upgraded || activeReclaimFilterCount(query) > 0
  if (filtered || query.q.trim() !== "") {
    return (
      <EmptyState
        actions={
          filtered ? (
            <Button
              onClick={() => update(DEFAULT_RECLAIM_QUERY)}
              variant="outline"
            >
              {t("reclaim.toolbar.clearFilters")}
            </Button>
          ) : (
            <Button onClick={() => update({ q: "" })} variant="outline">
              {t("reclaim.noMatch.clearSearch")}
            </Button>
          )
        }
        description={t("reclaim.noMatch.description")}
        testId="items-reclaim-no-match"
        title={t("reclaim.noMatch.title")}
        variant="no-match"
      />
    )
  }
  if (!query.safe) {
    return (
      <EmptyState
        description={t("reclaim.empty.description")}
        testId="items-reclaim-empty"
        title={t("reclaim.empty.title")}
      />
    )
  }
  return (
    <EmptyState
      actions={
        <Button onClick={() => update({ safe: false })} variant="outline">
          {t("reclaim.none.showAll")}
        </Button>
      }
      description={t("reclaim.none.description")}
      testId="items-reclaim-none"
      title={t("reclaim.none.title")}
    />
  )
}
