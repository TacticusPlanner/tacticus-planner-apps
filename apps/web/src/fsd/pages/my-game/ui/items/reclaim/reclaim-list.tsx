import { useTranslation } from "react-i18next"
import { equipmentSlotIcon } from "@workspace/game-catalog"
import type { EquipmentStorageModel } from "@workspace/game-catalog"

import {
  ItemIcon,
  RELIC_GROUP,
  rarityGroupIconRarity,
  scaleCost,
} from "@/shared/equipment"
import { CountBadge, EntityIcon, ListDivider, RarityIcon } from "@/shared/ui"

import { reclaimRowNote } from "../../../model/items/reclaim"
import type {
  ReclaimPlan,
  ReclaimReason,
  ReclaimStack,
} from "../../../model/items/reclaim"
import type { ReclaimGroup } from "../../../model/items/reclaim-query"
import { CostAmounts } from "../item-cost"

type Item = EquipmentStorageModel

/** "Safe to reclaim: 23 items" with what they return, then the same for every spare. */
export function ReclaimSummary({ plan }: { plan: ReclaimPlan<Item> }) {
  const { t } = useTranslation("myItems")
  return (
    <section
      aria-label={t("reclaim.summary.title")}
      className="flex flex-col gap-2 rounded-lg border bg-card p-3"
      data-testid="items-reclaim-summary"
    >
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <dt className="font-semibold">{t("reclaim.summary.title")}</dt>
          <dd className="flex flex-wrap items-center gap-3">
            <span
              className="tabular-nums"
              data-testid="items-reclaim-safe-count"
            >
              {t("reclaim.summary.items", { count: plan.safe.copies })}
            </span>
            <CostAmounts cost={plan.safe.value} iconSize="icon-md" />
          </dd>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <dt>{t("reclaim.summary.all")}</dt>
          <dd className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              {t("reclaim.summary.items", { count: plan.all.copies })}
            </span>
            <CostAmounts cost={plan.all.value} iconSize="icon-md" />
          </dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {t("reclaim.summary.note")}
      </p>
    </section>
  )
}

function useReasonText() {
  const { t } = useTranslation(["myItems", "progression"])
  return (reason: ReclaimReason): string => {
    switch (reason.kind) {
      case "covered": {
        return t("reclaim.reasons.covered", {
          rarity: t(`progression:rarities.${reason.rarity}`, {
            defaultValue: reason.rarity,
          }),
        })
      }
      case "surplus": {
        return t("reclaim.reasons.surplus", {
          count: reason.users,
          extra: reason.extra,
        })
      }
      case "needed": {
        return t("reclaim.reasons.needed", { count: reason.users })
      }
      case "relic": {
        return t("reclaim.reasons.relic")
      }
      case "mythic": {
        return t("reclaim.reasons.mythic")
      }
    }
  }
}

/** The stacks by slot (as the game's Reclaim items screen groups them), by rarity, or in one list. */
export function ReclaimList({
  group,
  groups,
  itemName,
  slotName,
}: {
  group: ReclaimGroup
  groups: readonly { key: string; stacks: ReclaimStack<Item>[] }[]
  itemName: (item: Item) => string
  slotName: (type: string) => string
}) {
  const { t } = useTranslation(["progression", "gameUi"])
  const labelOf = (key: string) =>
    group === "slot"
      ? slotName(key)
      : key === RELIC_GROUP
        ? t("gameUi:items.relicItems")
        : t(`progression:rarities.${key}`, { defaultValue: key })
  return (
    <div className="flex flex-col gap-4" data-testid="items-reclaim-list">
      {groups.map((entry) => (
        <section className="flex flex-col gap-2" key={entry.key}>
          {group === "none" ? null : (
            <ListDivider
              aria-label={labelOf(entry.key)}
              heading="h3"
              icon={
                group === "slot" ? (
                  <EntityIcon
                    alt=""
                    size="icon"
                    src={equipmentSlotIcon(entry.key)}
                  />
                ) : (
                  <RarityIcon rarity={rarityGroupIconRarity(entry.key)} />
                )
              }
              label={
                <span className="flex items-center gap-2">
                  {labelOf(entry.key)}
                  <CountBadge count={entry.stacks.length} />
                </span>
              }
            />
          )}
          <ul className="flex flex-col divide-y rounded-lg border bg-card">
            {entry.stacks.map((stack) => (
              <StackRow
                itemName={itemName}
                key={`${stack.item.id}-${stack.level}`}
                stack={stack}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** One stack: the item at its level, how many to reclaim and why, and what they return. */
function StackRow({
  stack,
  itemName,
}: {
  stack: ReclaimStack<Item>
  itemName: (item: Item) => string
}) {
  const { t } = useTranslation("myItems")
  const reasonText = useReasonText()
  const note = reclaimRowNote(stack)
  return (
    <li
      className="flex flex-wrap items-center gap-3 p-3"
      data-item-id={stack.item.id}
      data-testid="item-reclaim-stack"
    >
      <ItemIcon item={stack.item} level={stack.level} size="icon-2xl" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{itemName(stack.item)}</span>
        <span className="text-xs text-muted-foreground">
          {note.kind === "allReserved"
            ? t("reclaim.reasons.allReserved", { count: note.count })
            : note.reserved > 0
              ? `${reasonText(note.reason)} · ${t("reclaim.reserved", { count: note.reserved })}`
              : reasonText(note.reason)}
        </span>
      </span>
      <span className="flex flex-col items-end gap-0.5 text-sm">
        <span
          className={
            stack.safe > 0
              ? "font-semibold tabular-nums"
              : "text-muted-foreground tabular-nums"
          }
        >
          {stack.safe > 0
            ? t("reclaim.reclaim", { safe: stack.safe, spare: stack.spare })
            : t("reclaim.keep", { count: stack.spare })}
        </span>
        {stack.safe > 0 ? (
          <CostAmounts
            className="text-muted-foreground"
            cost={scaleCost(stack.value, stack.safe)}
            iconSize="icon-md"
          />
        ) : null}
      </span>
    </li>
  )
}
