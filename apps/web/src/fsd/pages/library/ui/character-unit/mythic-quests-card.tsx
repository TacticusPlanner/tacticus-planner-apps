import { useTranslation } from "react-i18next"
import {
  abilityBadgeIcon,
  allianceOrbIcon,
  equipmentSlotIcon,
  goldIcon,
  shardIcon,
  xpBookIcon,
} from "@workspace/game-catalog"
import type { EquipmentStorageModel, GameIcon } from "@workspace/game-catalog"

import { AbilityText } from "@/shared/ability-text"
import { EntityIcon, IconCount } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import {
  mythicQuestReward,
  mythicTaskVariables,
} from "../../model/mythic-quests"
import type {
  MythicQuestData,
  MythicQuestReward,
} from "../../model/mythic-quests"

function RewardChip({
  reward,
  equipment,
}: {
  reward: MythicQuestReward
  equipment: readonly EquipmentStorageModel[]
}) {
  const { t, i18n } = useTranslation([
    "library",
    "characters",
    "equipmentItems",
  ])
  let icon: GameIcon | undefined
  let label: string
  switch (reward.kind) {
    case "mythicShards":
      icon = shardIcon("Mythic")
      label = t("characterUnit.mythic.rewards.mythicShards", {
        name: t(`characters:${reward.unitId}`, { defaultValue: reward.unitId }),
      })
      break
    case "ascensionOrb":
      icon = allianceOrbIcon("Mythic", reward.alliance)
      label = t("characterUnit.mythic.rewards.ascensionOrb", {
        alliance: t(`npcs.alliances.${reward.alliance}`, {
          defaultValue: reward.alliance,
        }),
      })
      break
    case "abilityBadge":
      icon = abilityBadgeIcon("Mythic", reward.alliance)
      label = t("characterUnit.mythic.rewards.abilityBadge", {
        alliance: t(`npcs.alliances.${reward.alliance}`, {
          defaultValue: reward.alliance,
        }),
      })
      break
    case "xp":
      icon = xpBookIcon("Mythic")
      label = t("characterUnit.mythic.rewards.xp")
      break
    case "gold":
      icon = goldIcon()
      label = t("characterUnit.mythic.rewards.gold")
      break
    case "equipment": {
      const item = equipment.find((entry) => entry.id === reward.equipmentId)
      icon = item ? equipmentSlotIcon(item.type) : undefined
      label = t(`equipmentItems:${reward.equipmentId}`, {
        defaultValue: item?.name ?? reward.equipmentId,
      })
      break
    }
  }
  const format = numberFormat(i18n.language)
  // Equipment keeps its name: the slot icon alone doesn't say which item it is.
  if (icon !== undefined && reward.kind !== "equipment") {
    return (
      <IconCount
        icon={icon}
        name={label}
        count={format.format(reward.quantity)}
        data-testid="mythic-quest-reward"
      />
    )
  }
  return (
    <li
      className="inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-semibold"
      data-testid="mythic-quest-reward"
    >
      {icon === undefined ? null : <EntityIcon size="icon" src={icon} alt="" />}
      {`${format.format(reward.quantity)} × ${label}`}
    </li>
  )
}

/**
 * Up to five quest rows: number badge, task text (V1's templates with the task's values), and
 * reward chips. Not rendered for a character without quest data.
 */
export function MythicQuestsList({
  quests,
  template,
  unitName,
  nameOf,
  equipment,
}: {
  quests: readonly MythicQuestData[]
  template: (locaKey: string) => string | undefined
  unitName: string
  nameOf: (unitId: string) => string
  equipment: readonly EquipmentStorageModel[]
}) {
  const { t } = useTranslation(["traits", "damageTypes", "abilities"])
  const labelOf = (key: string, value: string) => {
    if (key === "trait") return t(`traits:${value}`, { defaultValue: value })
    if (key === "damageProfileType")
      return t(`damageTypes:${value}`, { defaultValue: value })
    // A unit effect named after an ability (Armour of Shrieking Souls) reads as that ability;
    // other effect ids have no localized name yet and show as served.
    if (key === "unitEffect")
      return t(`abilities:${value}`, { defaultValue: value })
    return value
  }

  return (
    <ol
      className="grid grid-cols-[repeat(auto-fit,minmax(min(26.25rem,100%),1fr))] gap-x-6"
      data-testid="unit-mythic-quests"
    >
      {quests.map((quest) => (
        <li
          key={quest.number}
          className="flex gap-3 border-t py-3"
          data-testid={`unit-mythic-quest-${quest.number}`}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
            {quest.number}
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            {quest.tasks.map((task, index) => {
              const text = template(task.locaKey)
              return text ? (
                <AbilityText
                  key={index}
                  text={text}
                  level={1}
                  variables={mythicTaskVariables(task, nameOf, labelOf)}
                  rarity="Mythic"
                  unitName={unitName}
                  className="text-sm leading-[1.45]"
                />
              ) : null
            })}
            <ul className="flex flex-wrap gap-1.5">
              {quest.rewards.map((reward, index) => (
                <RewardChip
                  key={index}
                  reward={mythicQuestReward(reward)}
                  equipment={equipment}
                />
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  )
}
