import { useId } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import type { FactionGroup, UnitId } from "@workspace/game-domain"

import { ToolbarField, UnitCombobox } from "@/shared/ui"

import { OFFER_REWARD_KINDS } from "../../model/offers/offer-reward-kinds"
import type { OfferRewardKind } from "../../model/offers/offer-reward-kinds"

const ALL_REWARDS = "__all__"

/** The Unit filter: a character or MoW to keep the offers that pay its shards or unlock it. */
export function UnitFilter({
  groups,
  icon,
  value,
  onChange,
}: {
  groups: FactionGroup[]
  icon: (unit: UnitId) => string | undefined
  value: string
  onChange: (unit: string) => void
}) {
  const { t } = useTranslation("library")
  return (
    <div className="flex items-center gap-1" data-testid="library-offers-unit">
      <UnitCombobox
        emptyText={t("offers.toolbar.unitEmpty")}
        groups={groups}
        icon={icon}
        onChange={onChange}
        placeholder={t("offers.toolbar.unit")}
        value={value === "" ? undefined : (value as UnitId)}
      />
      {value === "" ? null : (
        <Button
          aria-label={t("offers.toolbar.clearUnit")}
          onClick={() => onChange("")}
          size="icon"
          variant="ghost"
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  )
}

/** The Reward filter: orbs, upgrades, items, ability badges or MoW components. */
export function RewardSelect({
  value,
  onChange,
}: {
  value: OfferRewardKind | ""
  onChange: (reward: OfferRewardKind | "") => void
}) {
  const { t } = useTranslation("library")
  const labelId = useId()
  return (
    <ToolbarField
      label={t("offers.toolbar.reward")}
      labelId={labelId}
      testId="library-offers-reward"
    >
      <Select
        onValueChange={(next) =>
          onChange(OFFER_REWARD_KINDS.find((kind) => kind === next) ?? "")
        }
        value={value === "" ? ALL_REWARDS : value}
      >
        <SelectTrigger aria-labelledby={labelId} className="min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" position="popper">
          <SelectItem value={ALL_REWARDS}>
            {t("offers.toolbar.allRewards")}
          </SelectItem>
          {OFFER_REWARD_KINDS.map((kind) => (
            <SelectItem key={kind} value={kind}>
              {t(`offers.toolbar.rewardKinds.${kind}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ToolbarField>
  )
}
