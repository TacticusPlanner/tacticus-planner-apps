import { useMemo } from "react"

import { useGuildRaidMetaCatalog } from "@/entities/guild-raid-meta"

export type RaidComp = { id: string; name: string; portrait?: string }

/** The raid comps in the catalog's order. A comp's id is its name; its icon is the hero that marks it. */
export function useRaidComps() {
  const catalog = useGuildRaidMetaCatalog()
  return useMemo(() => {
    const comps: RaidComp[] =
      catalog.status === "ready"
        ? catalog.meta.comps.map((comp) => ({
            id: comp.id,
            name: comp.id,
            portrait: catalog.presentation.resolveSignature(
              comp.signatureUnitId
            ).portraitUrl,
          }))
        : []
    const byId = new Map(comps.map((comp) => [comp.id, comp]))
    return {
      ids: comps.map((comp) => comp.id),
      // While the catalog loads, or for a comp it doesn't know yet, the name alone.
      comp: (id: string): RaidComp => byId.get(id) ?? { id, name: id },
    }
  }, [catalog])
}
