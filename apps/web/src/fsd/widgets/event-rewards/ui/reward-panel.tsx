import { Fragment, createContext, use } from "react"
import type { ReactNode } from "react"
import type {
  GameCatalogEventShopRewardRange,
  GameIcon,
} from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import { hasNode } from "@/shared/lib"
import { CountBadge, EntityIcon, HintTrigger } from "@/shared/ui"

import { rewardAmount } from "../lib/reward-amount"
import type { EventRewardFormat } from "../model/use-event-reward-format"

type Reward = Pick<GameCatalogEventShopRewardRange, "type" | "min" | "max">

/** A card with a label and a note on the right ("Daily · 6 a day · 600 Event points a day"). */
export function RewardPanel({
  label,
  count,
  note,
  children,
  testId,
  className,
}: {
  label: string
  /** How many items the card lists, in a badge beside the label. */
  count?: number
  note?: ReactNode
  children: ReactNode
  testId?: string
  className?: string
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-4",
        className
      )}
      data-testid={testId}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          {label}
          {count === undefined ? null : <CountBadge count={count} />}
        </h3>
        {hasNode(note) ? (
          <span className="inline-flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
            {note}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  )
}

/** "[icon] 90 Event points": a reward's icon, amount and name. */
function PlainReward({
  amount,
  label,
  iconUrl,
}: {
  amount: string
  label: string
  iconUrl?: GameIcon
}) {
  return (
    <span className="inline-flex items-center gap-1">
      {iconUrl === undefined ? null : (
        <EntityIcon size="icon" alt="" src={iconUrl} />
      )}
      <span>
        <span className="font-semibold text-foreground tabular-nums">
          {amount}
        </span>{" "}
        {label}
      </span>
    </span>
  )
}

/** "[icon] 90 + [icon] 50": each reward's icon and amount, its name in a tooltip (a single item
 *  shows its icon alone). A reward with no icon keeps its name in the text. */
function CompactReward({
  reward,
  format,
}: {
  reward: Reward
  format: EventRewardFormat
}) {
  const text = format.reward(reward.type)
  const amount = rewardAmount(reward, format)
  const single = reward.min === 1 && reward.max === 1
  const label = single ? text.label : `${amount} ${text.label}`
  if (text.iconUrl === undefined)
    return <PlainReward amount={amount} label={text.label} />
  return (
    <HintTrigger className="gap-1" label={label}>
      <EntityIcon size="icon" alt="" src={text.iconUrl} />
      {single ? null : (
        <span className="font-semibold text-foreground tabular-nums">
          {amount}
        </span>
      )}
    </HintTrigger>
  )
}

const CompactRewardsContext = createContext(false)

/** Shows every RewardText inside it compact: icons and amounts, the names in hints (the Survival
 *  page, where the same few rewards repeat). */
export function CompactRewards({ children }: { children: ReactNode }) {
  return <CompactRewardsContext value>{children}</CompactRewardsContext>
}

/** "[icon] 90 Event points + [icon] 50 Event currency"; `compact` (or a surrounding
 *  CompactRewards) drops the names into hints. */
export function RewardText({
  rewards,
  format,
  suffix,
  compact: compactProp,
}: {
  rewards: readonly Reward[]
  format: EventRewardFormat
  suffix?: string
  compact?: boolean
}) {
  const compact = compactProp ?? use(CompactRewardsContext)
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
      {rewards.map((reward, index) => {
        const text = format.reward(reward.type)
        if (compact) {
          return (
            <Fragment key={reward.type}>
              {index > 0 ? <span aria-hidden="true">+</span> : null}
              <CompactReward format={format} reward={reward} />
            </Fragment>
          )
        }
        return (
          <Fragment key={reward.type}>
            {index > 0 ? <span aria-hidden="true">+</span> : null}
            <PlainReward
              amount={rewardAmount(reward, format)}
              iconUrl={text.iconUrl}
              label={text.label}
            />
          </Fragment>
        )
      })}
      {suffix ? <span>{suffix}</span> : null}
    </span>
  )
}
