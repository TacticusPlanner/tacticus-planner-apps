import type { ComponentType, ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { medalIcon, milestoneMedalIcon } from "@workspace/game-catalog"
import type {
  CampaignBattleStorageModel,
  GameIcon,
} from "@workspace/game-catalog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import { numberFormat } from "@/shared/lib"
import { EntityIcon, HintLines, HintTrigger } from "@/shared/ui"

import { campaignBattleRewards } from "../model/campaign-battle-rewards"
import type {
  CampaignOneTimeReward,
  CampaignWinReward,
} from "../model/campaign-battle-rewards"

/** A reward's name and icon from its id, as the host formats rewards (`useEventRewardFormat`). */
export interface CampaignRewardFormat {
  reward: (rewardId: string) => { label: string; iconUrl?: GameIcon }
}

/** A component that gets the reward format where it is rendered and hands it to its children
 *  (`WithEventRewardFormat`), so the dialog loads reward copy and catalogs only when it opens. */
export type CampaignRewardFormatSource = ComponentType<{
  children: (format: CampaignRewardFormat) => ReactNode
}>

/**
 * A battle's rewards: what every win pays, with its drop rate and the pieces it gives per energy
 * spent (with the energy one piece costs when that's under one per energy), then the one-time
 * rewards for the first win with 1, 2 or 3 medals and for event milestones. The column headers
 * explain themselves in a hint a tap opens.
 */
export function CampaignBattleRewards({
  battle,
  format,
}: {
  battle: Pick<CampaignBattleStorageModel, "rewards" | "energyCost">
  /** Names and icons for the rewards. */
  format: CampaignRewardFormat
}) {
  const { t, i18n } = useTranslation("dailies")
  const { perWin, oneTime } = campaignBattleRewards(battle)
  if (perWin.length === 0 && oneTime.length === 0) return null
  return (
    <section
      aria-labelledby="campaign-battle-rewards-heading"
      className="flex min-w-0 flex-col gap-2"
      data-testid="campaign-battle-rewards"
    >
      <h3
        className="text-sm font-semibold"
        id="campaign-battle-rewards-heading"
      >
        {t("locationDetails.rewards.title")}
      </h3>
      {perWin.length > 0 ? (
        <Table data-testid="campaign-battle-win-rewards">
          <TableHeader>
            <TableRow>
              <TableHead>{t("locationDetails.rewards.everyWin")}</TableHead>
              <TableHead className="text-right">
                <HeaderHint
                  hint={t("locationDetails.rewards.dropRateHint")}
                  label={t("locationDetails.rewards.dropRate")}
                />
              </TableHead>
              <TableHead className="text-right">
                <HeaderHint
                  hint={t("locationDetails.rewards.perEnergyHint")}
                  label={t("locationDetails.rewards.perEnergy")}
                />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {perWin.map((reward) => (
              <WinRewardRow
                format={format}
                key={reward.id}
                language={i18n.language}
                reward={reward}
              />
            ))}
          </TableBody>
        </Table>
      ) : null}
      {oneTime.length > 0 ? (
        <Table data-testid="campaign-battle-one-time-rewards">
          <TableHeader>
            <TableRow>
              <TableHead>{t("locationDetails.rewards.oneTime")}</TableHead>
              <TableHead>{t("locationDetails.rewards.reward")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {oneTime.map((reward) => (
              <OneTimeRewardRow
                format={format}
                key={`${reward.medals ?? reward.milestone}-${reward.id}`}
                language={i18n.language}
                reward={reward}
              />
            ))}
          </TableBody>
        </Table>
      ) : null}
    </section>
  )
}

function HeaderHint({ label, hint }: { label: string; hint: string }) {
  return (
    <HintTrigger
      className="ml-auto underline decoration-dotted underline-offset-4"
      hint={<HintLines lines={[label, hint]} />}
      label={label}
    >
      {label}
    </HintTrigger>
  )
}

function amountText(
  amount: { min: number; max: number },
  language: string
): string {
  const number = numberFormat(language)
  return amount.min === amount.max
    ? `×${number.format(amount.max)}`
    : `${number.format(amount.min)}–${number.format(amount.max)}`
}

function RewardName({
  id,
  amount,
  format,
  language,
}: {
  id: string
  amount?: { min: number; max: number }
  format: CampaignRewardFormat
  language: string
}) {
  const display = format.reward(id)
  return (
    <span className="flex min-w-0 items-center gap-2">
      <EntityIcon
        alt=""
        className="shrink-0"
        size="icon-lg"
        src={display.iconUrl}
      />
      <span className="min-w-0 whitespace-normal">
        {display.label}
        {amount ? (
          <span className="ml-1 text-muted-foreground tabular-nums">
            {amountText(amount, language)}
          </span>
        ) : null}
      </span>
    </span>
  )
}

function WinRewardRow({
  reward,
  format,
  language,
}: {
  reward: CampaignWinReward
  format: CampaignRewardFormat
  language: string
}) {
  const { t } = useTranslation("dailies")
  const percent = numberFormat(language, {
    style: "percent",
    maximumFractionDigits: 1,
  })
  const rate = numberFormat(language, { maximumSignificantDigits: 2 })
  const whole = numberFormat(language)
  const dropRate =
    reward.chance === undefined
      ? reward.extraChance === undefined
        ? t("locationDetails.rewards.guaranteed")
        : t("locationDetails.rewards.guaranteedPlusOne", {
            percent: percent.format(reward.extraChance),
          })
      : percent.format(reward.chance)
  return (
    <TableRow data-reward={reward.id}>
      <TableCell className="whitespace-normal">
        <RewardName
          amount={reward.amount}
          format={format}
          id={reward.id}
          language={language}
        />
      </TableCell>
      <TableCell className="text-right whitespace-normal text-muted-foreground tabular-nums">
        {dropRate}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {reward.perEnergy === undefined ? (
          "–"
        ) : (
          <span className="flex flex-col items-end">
            <span>{rate.format(reward.perEnergy)}</span>
            {reward.perEnergy > 0 && reward.perEnergy < 1 ? (
              <span className="text-xs text-muted-foreground">
                {t("locationDetails.rewards.energyEach", {
                  energy: whole.format(Math.round(1 / reward.perEnergy)),
                })}
              </span>
            ) : null}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}

function OneTimeRewardRow({
  reward,
  format,
  language,
}: {
  reward: CampaignOneTimeReward
  format: CampaignRewardFormat
  language: string
}) {
  const { t } = useTranslation("dailies")
  const condition =
    reward.milestone === undefined
      ? t("locationDetails.rewards.medals", { count: reward.medals ?? 0 })
      : t("locationDetails.rewards.milestone", {
          milestone: t(`battleProgress.milestones.${reward.milestone}`),
        })
  return (
    <TableRow>
      <TableCell>
        <HintTrigger
          className="gap-0.5"
          data-testid="campaign-battle-one-time-condition"
          label={condition}
        >
          {reward.milestone === undefined ? (
            Array.from({ length: reward.medals ?? 0 }, (_, index) => (
              <EntityIcon alt="" key={index} size="icon" src={medalIcon()} />
            ))
          ) : (
            <EntityIcon
              alt=""
              size="icon"
              src={milestoneMedalIcon(reward.milestone)}
            />
          )}
        </HintTrigger>
      </TableCell>
      <TableCell className="whitespace-normal">
        <RewardName
          amount={reward.amount}
          format={format}
          id={reward.id}
          language={language}
        />
      </TableCell>
    </TableRow>
  )
}
