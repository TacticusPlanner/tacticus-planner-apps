import { useTranslation } from "react-i18next"
import type { Rarity, UpgradeId } from "@workspace/game-domain"

import { UpgradeIcon } from "@/shared/ui"

import type { RecipeNode } from "../lib/material-sources"

/** A recipe's parts, each with its own parts nested below it when it is crafted. */
export function RecipeList({
  nodes,
  describe,
  format,
}: {
  nodes: readonly RecipeNode[]
  describe: (id: UpgradeId) => {
    name: string
    rarity: Rarity | undefined
    crafted: boolean | undefined
  }
  format: (value: number) => string
}) {
  const { t } = useTranslation("inventory")
  return (
    <ul className="flex flex-col gap-1.5">
      {nodes.map((node, index) => {
        const part = describe(node.id)
        return (
          <li className="flex flex-col gap-1.5" key={`${node.id}-${index}`}>
            <span className="flex items-center gap-2 text-sm">
              <UpgradeIcon
                crafted={part.crafted}
                id={node.id}
                rarity={part.rarity}
              />
              <span className="tabular-nums">{node.count} ×</span>
              <span className="min-w-0 font-medium">{part.name}</span>
              {node.have === null ? null : (
                <span className="ms-auto shrink-0 text-muted-foreground tabular-nums">
                  {t("upgrades.details.partHave", { have: format(node.have) })}
                </span>
              )}
            </span>
            {node.parts.length > 0 ? (
              <div className="ms-4 border-s ps-3">
                <RecipeList
                  describe={describe}
                  format={format}
                  nodes={node.parts}
                />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
