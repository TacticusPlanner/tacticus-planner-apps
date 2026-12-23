import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Target } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  SelectionGroup,
  SelectionItem,
} from "@workspace/ui/components/selection-group"
import { cn } from "@workspace/ui/lib/utils"

import type { HreRarityStepId, HreStep } from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"

import type { EarnablePoints, TargetPlan } from "../../model/hre-payoff-view"
import { StepLabel } from "./payoff-parts"

/**
 * The points each tier needs at the picked rank and spend. Tapping a tier makes it the target
 * (tapping it again clears it) and opens what it takes a day under it, with links to earn the points.
 * A past event's list is read-only.
 */
export function PointsNeededCard({
  needed,
  reached,
  tier,
  plan,
  earnable,
  onTierPicked,
}: {
  needed: readonly { step: HreStep; points: number | null }[]
  reached: HreStep | null
  tier: HreRarityStepId | null
  /** What the target still takes; null without a target. */
  plan: TargetPlan | null
  /** What the player can still earn, or null while unknown. */
  earnable: EarnablePoints | null
  /** Null for a past event, whose list can't set a target. */
  onTierPicked: ((tier: HreRarityStepId | null) => void) | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const pointsText = (points: number | null) =>
    points === null
      ? t("payoff.needed.unreachable")
      : points === 0
        ? t("payoff.needed.none")
        : t("payoff.needed.points", { points: numbers.format(points) })
  const row = ({ step, points }: { step: HreStep; points: number | null }) => (
    <>
      <span
        className={cn(
          "flex items-center gap-2",
          step.id === reached?.id && "font-semibold"
        )}
      >
        <StepLabel step={step} />
        {step.id === tier ? (
          <Target
            aria-hidden="true"
            className="size-icon-sm shrink-0 text-primary"
          />
        ) : null}
      </span>
      <span
        className={
          points === null
            ? "shrink-0 whitespace-nowrap text-muted-foreground"
            : "shrink-0 font-medium whitespace-nowrap tabular-nums"
        }
      >
        {pointsText(points)}
      </span>
    </>
  )
  return (
    <Card data-testid="hre-payoff-needed">
      <CardHeader>
        <CardTitle>{t("payoff.needed.title")}</CardTitle>
        <CardDescription>
          {onTierPicked
            ? t("payoff.needed.description")
            : t("payoff.needed.descriptionPast")}
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        {onTierPicked ? (
          <SelectionGroup
            aria-label={t("payoff.needed.pickTarget")}
            className="divide-y"
            onValueChange={(value) =>
              onTierPicked(
                needed.find(({ step }) => step.id === value)?.step.id ?? null
              )
            }
            orientation="vertical"
            value={tier ?? ""}
          >
            {needed.map((item) => (
              <div
                className="py-0.5"
                data-current={item.step.id === reached?.id ? "true" : undefined}
                data-testid={`hre-payoff-needed-${item.step.id}`}
                key={item.step.id}
              >
                <SelectionItem
                  asChild
                  disabled={item.points === null && item.step.id !== tier}
                  value={item.step.id}
                >
                  <Pressable
                    className={cn(
                      "-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 pointer-coarse:min-h-12",
                      item.step.id === tier && "bg-primary/10"
                    )}
                  >
                    {row(item)}
                  </Pressable>
                </SelectionItem>
                {item.step.id === tier && plan ? (
                  <TargetDetails earnable={earnable} plan={plan} />
                ) : null}
              </div>
            ))}
          </SelectionGroup>
        ) : (
          <ul className="divide-y">
            {needed.map((item) => (
              <li
                className="flex items-center justify-between gap-3 py-1.5"
                data-current={item.step.id === reached?.id ? "true" : undefined}
                data-testid={`hre-payoff-needed-${item.step.id}`}
                key={item.step.id}
              >
                {row(item)}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** What the target takes a day, whether that is realistic, and where to earn it. */
function TargetDetails({
  plan,
  earnable,
}: {
  plan: TargetPlan
  earnable: EarnablePoints | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  if (plan.kind !== "perDay") {
    return (
      <p
        className="py-1.5 text-muted-foreground"
        data-testid="hre-payoff-target-plan"
      >
        {t(`payoff.target.${plan.kind}Details`)}
      </p>
    )
  }
  return (
    <div className="space-y-1 py-1.5" data-testid="hre-payoff-target-plan">
      <p>
        {t("payoff.target.perDay", {
          count: plan.days,
          points: numbers.format(plan.perDay),
          days: numbers.format(plan.days),
        })}
      </p>
      {earnable && earnable.end !== null ? (
        <p
          className="text-muted-foreground"
          data-testid="hre-payoff-target-earnable"
        >
          {plan.left <= earnable.left
            ? t("payoff.target.withinReach", {
                points: numbers.format(earnable.left),
              })
            : t("payoff.target.beyondReach", {
                points: numbers.format(earnable.left),
                missing: numbers.format(plan.left - earnable.left),
              })}
          {earnable.sinceEntry ? ` ${t("payoff.target.sinceEntry")}` : null}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-x-4">
        <Button asChild className="px-0" size="sm" variant="link">
          <Link to="/dailies/raids">{t("payoff.target.openRaids")}</Link>
        </Button>
        <Button asChild className="px-0" size="sm" variant="link">
          <Link to="/dailies/guild-raids">
            {t("payoff.target.openGuildRaids")}
          </Link>
        </Button>
      </div>
    </div>
  )
}
